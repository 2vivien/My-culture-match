/** GET /matches V2 : pool borné → gates → score → MMR → Top 50. */
import { redis } from '../../infrastructure/redis';
import { admissibleCandidates } from './love.admissibility';
import { loveCandidatesKey } from './love.blocks';
import { CACHE_TTL, LAMBDA_MMR_TOP50, MAX_CANDIDATES, MAX_PER_COUNTRY_TOP50 } from './love.config';
import { recordLoveEvent } from './love.events';
import { loadPairContexts } from './love.interactions';
import { candidateDto, loadViewer, rankPool } from './love.ranking';
import { retrieveLovePool } from './love.retrieval';
import type { LoveCandidateDto } from './love.types';

export async function getLoveCandidatesV2(userId: string): Promise<{ candidates: LoveCandidateDto[] }> {
  const viewer = await loadViewer(userId);
  if (!viewer.enabled) return { candidates: [] };
  const cached = await redis.get(loveCandidatesKey(userId));
  if (cached) return { candidates: JSON.parse(cached) as LoveCandidateDto[] };
  const pool = await retrieveLovePool(userId);
  const { rows, profiles } = await admissibleCandidates(userId, pool, viewer.features);
  const contexts = await loadPairContexts(userId, rows.map((r) => r.id));
  // Un seul cap pays est spécifié pour le Top 50 ; le cap objectif est désactivé (MAX_CANDIDATES).
  const ranked = rankPool(viewer.features, rows, profiles, MAX_CANDIDATES, LAMBDA_MMR_TOP50, MAX_PER_COUNTRY_TOP50, MAX_CANDIDATES, contexts);
  const candidates = ranked.map((entry) => candidateDto(entry.row, entry.score, viewer.features, entry.features));
  await Promise.all(ranked.map((entry, index) => recordLoveEvent(userId, entry.row.id, 'impression', index + 1, entry.score.raw, entry.score.confidence)));
  await redis.set(loveCandidatesKey(userId), JSON.stringify(candidates), 'EX', CACHE_TTL);
  return { candidates };
}
