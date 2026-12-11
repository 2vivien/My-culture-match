/** POST /search V2 : Top 4 réciproque, calibration [0,97], explications whitelistées. */
import { loveAiSearchesTotal, loveCardsDisplayedTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import { parseLoveQuery, validateCriteria, type LoveSearchCriteria } from './love.ai';
import { admissibleCandidates } from './love.admissibility';
import { LAMBDA_MMR_TOP4, MAX_PER_COUNTRY_TOP4, MAX_PER_GOAL_TOP4, TOP_K } from './love.config';
import { recordLoveEvent } from './love.events';
import { withSearchGoal, withSearchPreferences, withSearchRadius } from './love.features';
import { mapKeywordsToLifestyle } from './love.keywords';
import { loadPairContexts } from './love.interactions';
import { consumeLoveQuota, getLoveQuota } from './love.quota.service';
import { candidateDto, loadViewer, rankPool } from './love.ranking';
import { retrieveLovePool } from './love.retrieval';
import type { LoveSearchResult } from './love.types';

export async function getLoveSearchQuota(userId: string): Promise<{ limit: number; used: number; remaining: number; unlimited: boolean }> {
  const q = await getLoveQuota('search', userId);
  return { limit: q.limit, used: q.used, remaining: q.remaining ?? -1, unlimited: q.unlimited };
}

export async function searchLoveV2(
  userId: string, query: string, options: { skipQuota?: boolean } = {},
): Promise<{ query: string; criteria: LoveSearchCriteria; results: LoveSearchResult[]; remainingSearches: number }> {
  const clean = query.trim();
  if (clean.length < 3) throw AppError.badRequest('Décris un peu la personne que tu recherches', 'LOVE_QUERY_TOO_SHORT');
  const criteria = await parseLoveQuery(clean);
  return searchLoveV2WithCriteria(userId, criteria, options, clean);
}

/**
 * Entrée structurée du moteur V2 : les critères validés sont appliqués tels quels, sans
 * re-parse du texte. `query` ne sert qu'à l'écho de réponse ('' en voie conversationnelle).
 * Le rayon et l'objectif explicites priment côté demandeur uniquement ; les hard gates ne
 * lisent que âge/genre/pays/valeurs dures/distance (`love.hard-prefs.ts` inchangé).
 */
export async function searchLoveV2WithCriteria(
  userId: string, criteriaInput: LoveSearchCriteria, options: { skipQuota?: boolean } = {}, query = '',
): Promise<{ query: string; criteria: LoveSearchCriteria; results: LoveSearchResult[]; remainingSearches: number }> {
  const criteria = validateCriteria(criteriaInput);
  if (criteria.relationshipGoal === 'friendship') {
    throw AppError.badRequest('Friendship n’est pas un objectif Love : utilise les suggestions Follow', 'LOVE_GOAL_UNSUPPORTED');
  }
  const viewer = await loadViewer(userId);
  if (!viewer.enabled) throw AppError.forbidden('Active Love dans tes préférences de consentement pour lancer une recherche', 'LOVE_DISABLED');
  const quota = options.skipQuota ? await getLoveQuota('search', userId) : await consumeLoveQuota('search', userId);
  loveAiSearchesTotal.inc();
  const effectiveViewer = withSearchPreferences(
    withSearchGoal(withSearchRadius(viewer.features, criteria.distanceKm), criteria.relationshipGoal),
    criteria,
  );
  const pool = await retrieveLovePool(userId);
  const { rows, profiles } = await admissibleCandidates(userId, pool, effectiveViewer, criteria);
  const contexts = await loadPairContexts(userId, rows.map((r) => r.id));
  const ranked = rankPool(effectiveViewer, rows, profiles, TOP_K, LAMBDA_MMR_TOP4, MAX_PER_COUNTRY_TOP4, MAX_PER_GOAL_TOP4, contexts, mapKeywordsToLifestyle(criteria.keywords));
  const results: LoveSearchResult[] = ranked.map((entry, index) => ({
    ...candidateDto(entry.row, entry.score, effectiveViewer, entry.features),
    rank: index + 1,
    reasons: entry.score.reasons,
    breakdown: entry.score.breakdown,
    confidence: entry.score.confidence,
    raw: entry.score.raw,
    unavailable: entry.score.unavailable,
  }));
  loveCardsDisplayedTotal.inc(results.length);
  await Promise.all(ranked.map((entry, index) => recordLoveEvent(userId, entry.row.id, 'impression', index + 1, entry.score.raw, entry.score.confidence)));
  return { query, criteria, results, remainingSearches: quota.remaining ?? -1 };
}
