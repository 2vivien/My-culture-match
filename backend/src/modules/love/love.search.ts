/** POST /search V2 : Top 4 réciproque, calibration [0,97], explications whitelistées. */
import { loveAiSearchesTotal, loveCardsDisplayedTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import { parseLoveQuery, type LoveSearchCriteria } from './love.ai';
import { admissibleCandidates } from './love.admissibility';
import { LAMBDA_MMR_TOP4, MAX_PER_COUNTRY_TOP4, MAX_PER_GOAL_TOP4, TOP_K } from './love.config';
import { recordLoveEvent } from './love.events';
import { withSearchRadius } from './love.features';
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
  const viewer = await loadViewer(userId);
  if (!viewer.enabled) throw AppError.forbidden('Active Love dans tes préférences de consentement pour lancer une recherche', 'LOVE_DISABLED');
  const quota = options.skipQuota ? await getLoveQuota('search', userId) : await consumeLoveQuota('search', userId);
  loveAiSearchesTotal.inc();
  const criteria = await parseLoveQuery(clean);
  if (criteria.relationshipGoal === 'friendship') {
    throw AppError.badRequest('Friendship n’est pas un objectif Love : utilise les suggestions Follow', 'LOVE_GOAL_UNSUPPORTED');
  }
  const effectiveViewer = withSearchRadius(viewer.features, criteria.distanceKm);
  const pool = await retrieveLovePool(userId);
  const { rows, profiles } = await admissibleCandidates(userId, pool, effectiveViewer, criteria);
  const contexts = await loadPairContexts(userId, rows.map((r) => r.id));
  const ranked = rankPool(effectiveViewer, rows, profiles, TOP_K, LAMBDA_MMR_TOP4, MAX_PER_COUNTRY_TOP4, MAX_PER_GOAL_TOP4, contexts);
  const results: LoveSearchResult[] = ranked.map((entry, index) => ({
    ...candidateDto(entry.row, entry.score, effectiveViewer),
    rank: index + 1,
    reasons: entry.score.reasons,
    breakdown: entry.score.breakdown,
    confidence: entry.score.confidence,
    raw: entry.score.raw,
    unavailable: entry.score.unavailable,
  }));
  loveCardsDisplayedTotal.inc(results.length);
  await Promise.all(ranked.map((entry, index) => recordLoveEvent(userId, entry.row.id, 'impression', index + 1, entry.score.raw, entry.score.confidence)));
  return { query: clean, criteria, results, remainingSearches: quota.remaining ?? -1 };
}
