/** Chemin legacy : GET /matches historique (compatLove), conservé tel quel pour le fallback. */
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { redis } from '../../../infrastructure/redis';
import { AppError } from '../../../shared/utils/AppError';
import { compatLove } from '../../culture-engine/scoring';
import { canLikeForLoveBatch, viewableFieldsFor } from '../../consent/consent.service';
import type { FieldAccess } from '../../consent/consent.policy';
import { CACHE_TTL, MAX_CANDIDATES } from '../love.config';
import { loveCandidatesKey } from '../love.blocks';
import { computeAge, maskForViewer } from '../love.rules';
import type { LoveCandidateDto } from '../love.types';
import { assertAdult, blockedIds, toUserFeatures } from './love-legacy.shared';

/**
 * Le cache vit une heure : entre deux lectures, un retrait de consentement, un
 * blocage, un bannissement ou une visibilité de profil fermée doivent être
 * appliqués. Les deux helpers batchés rechargent les réglages/users nécessaires
 * en bornant leurs requêtes aux ids présents dans le cache.
 */
export function revalidatedCachedCandidates(
  cached: readonly LoveCandidateDto[],
  likes: ReadonlyMap<string, boolean>,
  access: ReadonlyMap<string, FieldAccess>,
): LoveCandidateDto[] {
  return cached.filter((candidate) => likes.get(candidate.id) === true && access.get(candidate.id)?.profile === true);
}

export async function getLoveCandidatesLegacy(userId: string): Promise<{ candidates: LoveCandidateDto[] }> {
  const [me] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!me) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  assertAdult(me.birthdate);
  const cached = await redis.get(loveCandidatesKey(userId));
  if (cached) {
    const candidates = JSON.parse(cached) as LoveCandidateDto[];
    const [likes, access] = await Promise.all([
      canLikeForLoveBatch(userId, candidates.map((candidate) => candidate.id)),
      viewableFieldsFor(userId, candidates.map((candidate) => candidate.id)),
    ]);
    return { candidates: revalidatedCachedCandidates(candidates, likes, access) };
  }
  if (!(await import('../../consent/consent.service').then((m) => m.getConsentSettings(userId))).loveEnabled) return { candidates: [] };
  const blocked = await blockedIds(userId);
  const swiped = await redis.smembers(`love:swiped:${userId}`);
  const passed = await redis.smembers(`love:passed:${userId}`);
  const existingRows = await db.select({ candidateId: schema.loveMatches.candidateId }).from(schema.loveMatches).where(eq(schema.loveMatches.userId, userId));
  const alreadyMatched = new Set(existingRows.map((r) => r.candidateId));
  const candidates = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
    bio: schema.users.bio, location: schema.users.location, country: schema.users.country, region: schema.users.region,
    birthdate: schema.users.birthdate, gender: schema.users.gender, values: schema.users.values, languages: schema.users.languages,
  }).from(schema.users).where(and(eq(schema.users.profileCompleted, true), isNull(schema.users.bannedAt))).orderBy(sql`${schema.users.createdAt} DESC`).limit(200);
  const excluded = new Set([userId, ...blocked, ...swiped, ...passed, ...alreadyMatched]);
  const eligible = candidates.filter((c) => !excluded.has(c.id) && (computeAge(c.birthdate) ?? 0) >= 18);
  const likeMap = await canLikeForLoveBatch(userId, eligible.map((c) => c.id));
  const allowed = eligible.filter((c) => likeMap.get(c.id));
  const access = await viewableFieldsFor(userId, allowed.map((c) => c.id));
  const visible = allowed.map((c) => maskForViewer(c, access.get(c.id) ?? { profile: false, photos: false, country: false }));
  const result = visible.slice(0, MAX_CANDIDATES).map((c) => ({
    id: c.id, name: c.name, username: c.username, avatar: c.avatar, bio: c.bio, location: c.location,
    country: c.country, gender: c.gender, age: computeAge(c.birthdate),
    matchScore: compatLove(toUserFeatures(me), toUserFeatures(c)),
    sharedValues: (c.values ?? []).filter((v) => (me.values ?? []).includes(v)),
  }));
  await redis.set(loveCandidatesKey(userId), JSON.stringify(result), 'EX', CACHE_TTL);
  return { candidates: result };
}
