/**
 * #345 — Déclenchement explicite du moteur Love.
 *
 * Un tour de conversation ne lance jamais le moteur : il émet au mieux une proposition signée
 * (critères validés + jeton HMAC lié à l'utilisateur, au hash des critères et à une échéance).
 * Seule l'action explicite de l'utilisateur (POST /love/searches) transforme cette proposition
 * en appel moteur. Le jeton est à usage unique ; les critères ne peuvent pas être modifiés
 * entre la proposition et le clic. Jusqu'à #346, le jeton est sans état (aucune table) ;
 * #346 le remplacera par un snapshot `proposed` persisté.
 */
import { createHash } from 'node:crypto';
import { env } from '../../config/env';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { validateCriteria, type LoveSearchCriteria } from './love.ai';
import { assertLoveAdultUser } from './love.admissibility';
import { getLoveProfileAnswers } from './love.profile.service';
import { consumeLoveSearchQuotaRefundable, getLoveQuota } from './love.quota.service';
import { LOVE_ENGINE_UNAVAILABLE, searchLoveWithCriteria, type LoveEngineInfo } from './love.service';
import { preferencesFollowUp, replyForOutcome } from './love.conversation.shared';
import { SEARCH_CONFIRMATION_TTL_MS, verifySearchConfirmation } from './love.search-confirmation';
import type { LoveSearchResult } from './love.types';

export {
  canonicalJson, criteriaHash, issueSearchConfirmation, SEARCH_CONFIRMATION_TTL_MS, verifySearchConfirmation,
  type LoveSearchConfirmation,
} from './love.search-confirmation';

export type LoveSearchOutcome = {
  kind: 'results' | 'empty';
  reply: string;
  criteria: LoveSearchCriteria;
  results: LoveSearchResult[];
  engine: LoveEngineInfo;
  remainingSearches: number;
  followUp?: string;
};

const usedKey = (token: string) => `love:search-confirm:used:${createHash('sha256').update(token).digest('hex')}`;

/**
 * Seule voie de l'agent vers le moteur : action explicite de l'utilisateur, jeton vérifié,
 * usage unique, quota search consommé ici (et rendu si le moteur est en panne).
 */
export async function runConfirmedLoveSearch(userId: string, input: { criteria: unknown; confirmationToken: string }): Promise<LoveSearchOutcome> {
  await assertLoveAdultUser(userId);
  let criteria: LoveSearchCriteria;
  try {
    criteria = validateCriteria(input.criteria as LoveSearchCriteria);
  } catch {
    throw AppError.badRequest('Critères de recherche invalides', 'LOVE_CRITERIA_INVALID');
  }
  verifySearchConfirmation(userId, criteria, input.confirmationToken);
  const firstUse = await redis.set(usedKey(input.confirmationToken), '1', 'PX', SEARCH_CONFIRMATION_TTL_MS, 'NX');
  if (!firstUse) throw AppError.conflict('Cette recherche a déjà été lancée.', 'LOVE_SEARCH_ALREADY_RUN');

  // Le chemin legacy (flag off) facture déjà le quota search à chaque tour : pas de double débit.
  const quota = env.LOVE_RANKER_V2 === 'off' ? null : await consumeLoveSearchQuotaRefundable(userId).catch(async (error: unknown) => {
    await redis.del(usedKey(input.confirmationToken));
    throw error;
  });
  let result: Awaited<ReturnType<typeof searchLoveWithCriteria>>;
  try {
    result = await searchLoveWithCriteria(userId, criteria, { skipQuota: true });
  } catch (error) {
    if (error instanceof AppError && error.code === LOVE_ENGINE_UNAVAILABLE) {
      await quota?.refund();
      // Le jeton redevient utilisable : l'utilisateur peut réessayer sans nouvelle proposition.
      await redis.del(usedKey(input.confirmationToken));
    }
    throw error;
  }
  const returnedCriteria: LoveSearchCriteria = {
    ...criteria, ...result.criteria,
    ...(criteria.distanceKm !== undefined ? { distanceKm: criteria.distanceKm } : {}),
    ...(criteria.relationshipGoal !== undefined ? { relationshipGoal: criteria.relationshipGoal } : {}),
    ...(criteria.communication !== undefined ? { communication: criteria.communication } : {}),
    ...(criteria.conflictStyle !== undefined ? { conflictStyle: criteria.conflictStyle } : {}),
  };
  const count = result.results.length;
  const remaining = quota ? quota.state.remaining : (await getLoveQuota('search', userId)).remaining;
  const profile = count > 0 ? await getLoveProfileAnswers(userId) : null;
  return {
    kind: count > 0 ? 'results' : 'empty',
    reply: replyForOutcome(count),
    criteria: returnedCriteria,
    results: result.results,
    engine: result.engine,
    remainingSearches: remaining ?? -1,
    followUp: count > 0 ? preferencesFollowUp(Boolean(criteria.communication ?? profile?.communication)) : undefined,
  };
}
