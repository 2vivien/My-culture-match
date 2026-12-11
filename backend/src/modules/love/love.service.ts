/** Façade Love : dispatch LOVE_RANKER_V2 (A1). Exports historiques conservés. */
import { env } from '../../config/env';
import { logger } from '../../middleware/logger';
import { loveV2FallbackTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import type { LoveSearchCriteria } from './love.ai';
import { getLoveCandidatesLegacy } from './legacy/love-legacy.candidates';
import { searchLoveLegacy, searchLoveLegacyWithCriteria } from './legacy/love-legacy.search';
import { getLoveCandidatesV2 } from './love.candidates';
import { searchLoveV2, searchLoveV2WithCriteria } from './love.search';
import type { LoveCandidateDto } from './love.types';

export { assertLoveAdultUser } from './love.admissibility';
export { LOVE_REQUEST_TTL_DAYS } from './love.config';
export { swipe } from './love.swipe';
export { getIncomingLoveRequests, getOutgoingLoveRequests, acceptLoveRequest, declineLoveRequest, cancelOutgoingLoveRequest } from './love.requests';
export { getActiveLoveMatches } from './love.active';
export { getLoveSearchQuota } from './love.search';
export type { LoveCandidateDto, LoveSearchResult } from './love.types';

type SearchOptions = { skipQuota?: boolean };
type SearchResult = Awaited<ReturnType<typeof searchLoveV2>>;

export async function getLoveCandidates(userId: string): Promise<{ candidates: LoveCandidateDto[] }> {
  return env.LOVE_RANKER_V2 === 'off' ? getLoveCandidatesLegacy(userId) : getLoveCandidatesV2(userId);
}

export async function searchLove(userId: string, query: string, options: SearchOptions = {}): Promise<SearchResult> {
  if (env.LOVE_RANKER_V2 === 'off') return searchLoveLegacy(userId, query, options);
  try {
    return await searchLoveV2(userId, query, options);
  } catch (error) {
    loveV2FallbackTotal.inc();
    logger.warn({ err: { message: error instanceof Error ? error.message : String(error) } }, 'love V2 indisponible : fallback legacy');
    // Le V2 a pu consommer le quota recherche : le legacy ne le reconsomme pas.
    return searchLoveLegacy(userId, query, { ...options, skipQuota: true });
  }
}

/**
 * Voie structurée (conversations) : mêmes dispatch et fallback que la voie texte, mais les
 * critères validés traversent tels quels — aucun re-parse du texte de la demande.
 */
export async function searchLoveWithCriteria(
  userId: string, criteria: LoveSearchCriteria, options: SearchOptions = {},
): Promise<SearchResult> {
  if (env.LOVE_RANKER_V2 === 'off') return searchLoveLegacyWithCriteria(userId, criteria, options);
  try {
    return await searchLoveV2WithCriteria(userId, criteria, options);
  } catch (error) {
    loveV2FallbackTotal.inc();
    logger.warn({ err: { message: error instanceof Error ? error.message : String(error) } }, 'love V2 indisponible : fallback legacy');
    return searchLoveLegacyWithCriteria(userId, criteria, { ...options, skipQuota: true });
  }
}

export async function getLoveCandidate(userId: string, candidateId: string): Promise<{ candidate: LoveCandidateDto }> {
  const { candidates } = await getLoveCandidates(userId);
  const candidate = candidates.find((c) => c.id === candidateId);
  if (!candidate) throw AppError.notFound('Candidat introuvable', 'CANDIDATE_NOT_FOUND');
  return { candidate };
}
