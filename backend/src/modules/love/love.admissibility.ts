/** Gates durs batchés (spec §3.2) : blocage, ban, âge, swipes, consentement, visibilité. */
import { eq, inArray, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { loveLikeAllowedFor } from '../consent/consent.love';
import { viewableFieldsFor } from '../consent/consent.service';
import type { LoveSearchCriteria } from './love.ai';
import { counterpartsBlockedWith } from './love.blocks';
import { SCORING_POOL_LIMIT } from './love.config';
import { computeAge, isAdultForLove, maskForViewer } from './love.rules';
import { matchingSignals, loveProfileSchema, profileSearchDefaults } from './love.profile';
import { respectsHardPreferences, type HardPrefRow } from './love.hard-prefs';
import { normalized } from './love.features';
import type { LoveCandidateRow } from './love.retrieval';
import type { LoveFeatures } from './love.types';

export interface AdmissibleResult {
  rows: LoveCandidateRow[];
  profiles: Map<string, unknown>;
}

/** Contrôle d'âge du demandeur, pour les points d'entrée qui ne chargent pas son profil. */
export async function assertLoveAdultUser(userId: string): Promise<void> {
  const [row] = await db.select({ birthdate: schema.users.birthdate }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!row) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  if (!isAdultForLove(row.birthdate)) {
    throw AppError.forbidden('Love est réservé aux personnes majeures : renseigne ta date de naissance (18 ans minimum)', 'LOVE_ADULT_REQUIRED');
  }
}

export async function admissibleCandidates(
  userId: string, pool: LoveCandidateRow[], viewer: LoveFeatures, criteria?: LoveSearchCriteria,
): Promise<AdmissibleResult> {
  const profiles = new Map<string, unknown>();
  if (viewer.age === null || viewer.age < 18) return { rows: [], profiles };
  const blockedRows = await db.select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId })
    .from(schema.blocks).where(or(eq(schema.blocks.blockerId, userId), eq(schema.blocks.blockedId, userId)));
  const blocked = counterpartsBlockedWith(userId, blockedRows);
  const matchRows = await db.select({ userId: schema.loveMatches.userId, candidateId: schema.loveMatches.candidateId })
    .from(schema.loveMatches).where(or(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.candidateId, userId)));
  const matched = new Set(matchRows.map((r) => r.userId === userId ? r.candidateId : r.userId));
  const [swiped, passed, profileRows] = await Promise.all([
    redis.smembers(`love:swiped:${userId}`),
    redis.smembers(`love:passed:${userId}`),
    db.select({ userId: schema.loveProfiles.userId, answers: schema.loveProfiles.answers })
      .from(schema.loveProfiles).where(inArray(schema.loveProfiles.userId, pool.map((r) => r.id))),
  ]);
  for (const row of profileRows) profiles.set(row.userId, row.answers);
  const excluded = new Set([userId, ...blocked, ...matched, ...swiped, ...passed]);
  const candidates = pool.filter((r) => !excluded.has(r.id));
  if (candidates.length === 0) return { rows: [], profiles };
  const ids = candidates.map((c) => c.id);
  const [allowed, access] = await Promise.all([loveLikeAllowedFor(userId, ids), viewableFieldsFor(userId, ids)]);
  const rows: LoveCandidateRow[] = [];
  for (const candidate of candidates) {
    if (!allowed.get(candidate.id)) continue;
    const view = access.get(candidate.id);
    if (!view?.profile) continue;
    const masked = maskForViewer(candidate, view);
    const answers = profiles.get(candidate.id);
    const parsed = loveProfileSchema.safeParse(answers);
    const signals = parsed.success ? matchingSignals(parsed.data) : null;
    const radius = parsed.success ? profileSearchDefaults(parsed.data).distanceKm ?? null : null;
    const position = candidate.locationSharingEnabled && candidate.latitude !== null && candidate.longitude !== null
      ? { latitude: candidate.latitude, longitude: candidate.longitude } : null;
    // Pays interne brut (normalisé) pour le critère explicite uniquement ; le pays masqué reste celui du DTO.
    const hardCountry = normalized(candidate.internalCountry !== undefined ? candidate.internalCountry : masked.country) || null;
    const hard: HardPrefRow = { age: computeAge(candidate.birthdate), gender: masked.gender, country: hardCountry, position };
    // Valeurs dures du candidat si qualifiées, sinon toutes ses valeurs (rétrocompat).
    const candidateHardValues = signals?.hardValues ?? signals?.values ?? [];
    if (!respectsHardPreferences(viewer, hard, candidateHardValues, radius, criteria)) continue;
    rows.push(masked);
    if (rows.length >= SCORING_POOL_LIMIT) break;
  }
  return { rows, profiles };
}
