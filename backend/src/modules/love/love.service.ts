/** Façade Love : dispatch LOVE_RANKER_V2 (A1). Exports historiques conservés. */
import { env } from '../../config/env';
import { logger } from '../../middleware/logger';
import { loveEngineErrorsTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import type { LoveSearchCriteria } from './love.ai';
import { getLoveCandidatesLegacy } from './legacy/love-legacy.candidates';
import { searchLoveLegacy, searchLoveLegacyWithCriteria } from './legacy/love-legacy.search';
import { getLoveCandidatesV2 } from './love.candidates';
import { POLICY_VERSION } from './love.config';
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
/** Version du moteur qui a réellement produit la liste : affichée et auditée, jamais déduite. */
export type LoveEngineInfo = { algorithmVersion: 'love-v2' | 'legacy'; policyVersion: string };
type SearchResult = Awaited<ReturnType<typeof searchLoveV2>> & { engine: LoveEngineInfo };

export const LOVE_ENGINE_UNAVAILABLE = 'LOVE_ENGINE_UNAVAILABLE';

function engineInfo(): LoveEngineInfo {
  return env.LOVE_RANKER_V2 === 'off'
    ? { algorithmVersion: 'legacy', policyVersion: 'legacy' }
    : { algorithmVersion: 'love-v2', policyVersion: POLICY_VERSION };
}

/**
 * #345 : une seule voie de classement par requête. Les erreurs métier (quota, consentement,
 * critères) remontent telles quelles ; une panne technique répond 503 sans aucune liste,
 * jamais par un classement de secours non déclaré. Le legacy ne sert que si le flag
 * LOVE_RANKER_V2=off est posé explicitement, et la réponse le dit (`engine`).
 */
async function runEngine<T extends object>(run: () => Promise<T>): Promise<T & { engine: LoveEngineInfo }> {
  const engine = engineInfo();
  try {
    return { ...(await run()), engine };
  } catch (error) {
    if (error instanceof AppError) throw error;
    loveEngineErrorsTotal.inc({ engine: engine.algorithmVersion });
    logger.error({ err: { message: error instanceof Error ? error.message : String(error) }, engine: engine.algorithmVersion }, 'moteur Love indisponible : aucune sélection produite');
    throw new AppError(503, LOVE_ENGINE_UNAVAILABLE, 'La recherche Love est momentanément indisponible. Aucune sélection n’a été produite : réessaie dans quelques minutes.');
  }
}

export async function getLoveCandidates(userId: string): Promise<{ candidates: LoveCandidateDto[] }> {
  return env.LOVE_RANKER_V2 === 'off' ? getLoveCandidatesLegacy(userId) : getLoveCandidatesV2(userId);
}

export async function searchLove(userId: string, query: string, options: SearchOptions = {}): Promise<SearchResult> {
  return runEngine(() => (env.LOVE_RANKER_V2 === 'off' ? searchLoveLegacy(userId, query, options) : searchLoveV2(userId, query, options)));
}

/** Voie structurée (conversations) : critères validés transmis tels quels, mêmes règles de panne que la voie texte. */
export async function searchLoveWithCriteria(
  userId: string, criteria: LoveSearchCriteria, options: SearchOptions = {},
): Promise<SearchResult> {
  return runEngine(() => (env.LOVE_RANKER_V2 === 'off'
    ? searchLoveLegacyWithCriteria(userId, criteria, options)
    : searchLoveV2WithCriteria(userId, criteria, options)));
}

export async function getLoveCandidate(userId: string, candidateId: string): Promise<{ candidate: LoveCandidateDto }> {
  const { candidates } = await getLoveCandidates(userId);
  const candidate = candidates.find((c) => c.id === candidateId);
  if (!candidate) throw AppError.notFound('Candidat introuvable', 'CANDIDATE_NOT_FOUND');
  return { candidate };
}
