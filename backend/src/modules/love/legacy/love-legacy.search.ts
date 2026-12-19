/** Chemin legacy : POST /search historique, formules inchangées (fallback A1). */
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { AppError } from '../../../shared/utils/AppError';
import { loveAiSearchesTotal, loveCardsDisplayedTotal } from '../../../infrastructure/monitoring/metrics';
import { compatLove } from '../../culture-engine/scoring';
import { canLikeForLoveBatch, viewableFieldsFor } from '../../consent/consent.service';
import { parseLoveQuery, validateCriteria, type LoveSearchCriteria } from '../love.ai';
import { consumeLoveQuota, getLoveQuota } from '../love.quota.service';
import { computeAge, maskForViewer } from '../love.rules';
import type { LoveSearchResult } from '../love.types';
import { assertAdult, blockedIds, normalized, toUserFeatures } from './love-legacy.shared';

function overlap(a: string[] | null | undefined, b: string[]): number {
  const aa = new Set((a ?? []).map(normalized));
  return b.filter((v) => aa.has(normalized(v))).length;
}

export async function searchLoveLegacy(
  userId: string, query: string, options: { skipQuota?: boolean } = {},
): Promise<{ query: string; criteria: LoveSearchCriteria; results: LoveSearchResult[]; remainingSearches: number }> {
  const clean = query.trim();
  if (clean.length < 3) throw AppError.badRequest('Décris un peu la personne que tu recherches', 'LOVE_QUERY_TOO_SHORT');
  const criteria = await parseLoveQuery(clean);
  return searchLoveLegacyWithCriteria(userId, criteria, options, clean);
}

/** Entrée structurée du chemin legacy : critères appliqués tels quels, formule inchangée. */
export async function searchLoveLegacyWithCriteria(
  userId: string, criteriaInput: LoveSearchCriteria, options: { skipQuota?: boolean } = {}, query = '',
): Promise<{ query: string; criteria: LoveSearchCriteria; results: LoveSearchResult[]; remainingSearches: number }> {
  const criteria = validateCriteria(criteriaInput);
  const [me] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!me) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  assertAdult(me.birthdate);
  const { getConsentSettings, updateConsentSettings } = await import('../../consent/consent.service');
  const consent = await getConsentSettings(userId);
  // Lancer une recherche vaut participation : Love s'active tout seul, sans réglage à retrouver.
  if (!consent.loveEnabled) await updateConsentSettings(userId, { loveEnabled: true });
  const quota = options.skipQuota ? await getLoveQuota('search', userId) : await consumeLoveQuota('search', userId);
  loveAiSearchesTotal.inc();
  const blocked = await blockedIds(userId);
  const existingRows = await db.select({ candidateId: schema.loveMatches.candidateId }).from(schema.loveMatches).where(eq(schema.loveMatches.userId, userId));
  const excluded = new Set([userId, ...blocked, ...existingRows.map((r) => r.candidateId)]);
  const candidates = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
    bio: schema.users.bio, location: schema.users.location, country: schema.users.country, region: schema.users.region,
    birthdate: schema.users.birthdate, gender: schema.users.gender, values: schema.users.values,
    languages: schema.users.languages, profileCompleted: schema.users.profileCompleted,
  }).from(schema.users).where(and(eq(schema.users.profileCompleted, true), isNull(schema.users.bannedAt))).orderBy(sql`${schema.users.createdAt} DESC`).limit(500);
  const likeMap = await canLikeForLoveBatch(userId, candidates.map((c) => c.id));
  const visible = candidates.filter((c) => {
    const age = computeAge(c.birthdate) ?? 0;
    if (excluded.has(c.id) || age < 18) return false;
    if (criteria.ageMin !== undefined && age < criteria.ageMin) return false;
    if (criteria.ageMax !== undefined && age > criteria.ageMax) return false;
    if (criteria.genders?.length && !(criteria.genders as readonly string[]).includes(c.gender ?? '')) return false;
    return Boolean(likeMap.get(c.id));
  });
  const access = await viewableFieldsFor(userId, visible.map((c) => c.id));
  const masked = visible.map((c) => maskForViewer(c, access.get(c.id) ?? { profile: false, photos: false, country: false }));
  const countryFiltered = criteria.countries?.length ? masked.filter((c) => criteria.countries!.some((country) => normalized(country) === normalized(c.country))) : masked;
  const meFeatures = toUserFeatures(me);
  const ranked = countryFiltered.map((c) => {
    const sharedValues = (c.values ?? []).filter((v) => (me.values ?? []).some((mine) => normalized(mine) === normalized(v)));
    const keywordOverlap = overlap([...(c.values ?? []), ...(c.languages ?? []), c.country, c.region, c.bio].filter(Boolean) as string[], criteria.keywords ?? []);
    const scoreBase = compatLove(meFeatures, toUserFeatures(c));
    const values = Math.min(100, Math.round(scoreBase * 0.45 + Math.min(100, sharedValues.length * 20) * 0.55));
    const goals = criteria.relationshipGoal ? 72 : 55;
    const language = overlap(c.languages, me.languages ?? []) > 0 ? 95 : 55;
    const culture = c.country && me.country && normalized(c.country) === normalized(me.country) ? 92 : 65;
    const interests = criteria.keywords?.length ? Math.min(100, 50 + keywordOverlap * 15) : 65;
    const score = Math.min(97, Math.max(50, Math.round(values * 0.4 + goals * 0.15 + language * 0.1 + culture * 0.15 + interests * 0.2)));
    const reasons: string[] = [];
    if (sharedValues.length) reasons.push(`${sharedValues.slice(0, 2).join(' et ')} en commun`);
    if (criteria.relationshipGoal === 'serious') reasons.push('Objectif orienté relation sérieuse');
    if (criteria.keywords?.some((k) => ['voyage', 'voyager'].includes(k)) && keywordOverlap > 0) reasons.push('Intérêt compatible avec les voyages');
    if (language > 80) reasons.push('Langues compatibles');
    if (culture > 85) reasons.push('Proximité culturelle intéressante');
    if (!reasons.length) reasons.push('Bonne compatibilité globale avec tes critères');
    return { id: c.id, name: c.name, username: c.username, avatar: c.avatar, bio: c.bio, location: c.location, country: c.country, gender: c.gender, age: computeAge(c.birthdate), matchScore: score, sharedValues, rank: 0, reasons: reasons.slice(0, 3), breakdown: { values, goals, language, culture, interests } };
  }).sort((a, b) => b.matchScore - a.matchScore).slice(0, 4).map((r, i) => ({ ...r, rank: i + 1 }));
  loveCardsDisplayedTotal.inc(ranked.length);
  return { query, criteria, results: ranked, remainingSearches: quota.remaining ?? -1 };
}
