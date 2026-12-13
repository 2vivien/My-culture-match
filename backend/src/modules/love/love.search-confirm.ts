/**
 * #345 / #346 — Déclenchement explicite du moteur Love, adossé aux snapshots.
 *
 * 1. Quand la conversation a réuni les critères, la route crée un snapshot `proposed`
 *    (critères validés figés + empreinte, échéance 15 min). Aucun appel moteur.
 * 2. Le clic de l'utilisateur (POST /love/searches { snapshotId }) réserve ce snapshot
 *    (un seul gagnant), lance le moteur sur les critères enregistrés — jamais sur des critères
 *    renvoyés par le client — puis écrit la liste exacte (vide comprise) en transaction.
 * Le client ne fournit jamais de critères ni de candidats au moteur par cette voie.
 */
import { env } from '../../config/env';
import { AppError } from '../../shared/utils/AppError';
import { loveSearchOutcomesTotal, loveSnapshotItemsTotal, rankBucket } from '../../infrastructure/monitoring/metrics';
import { validateCriteria, type LoveSearchCriteria } from './love.ai';
import { assertLoveAdultUser } from './love.admissibility';
import { LAMBDA_MMR_TOP4, MAX_PER_COUNTRY_TOP4, MAX_PER_GOAL_TOP4, TOP_K } from './love.config';
import { preferencesFollowUp, replyForOutcome } from './love.conversation.shared';
import { getLoveProfileAnswers } from './love.profile.service';
import { consumeLoveSearchQuotaRefundable, getLoveQuota } from './love.quota.service';
import { criteriaHash } from './love.search-confirmation';
import { LOVE_ENGINE_UNAVAILABLE, searchLove, searchLoveWithCriteria, type LoveEngineInfo } from './love.service';
import {
  claimProposedSnapshot, completeSnapshot, createExecutedSnapshot, createProposedSnapshot, failSnapshot, getOwnedSnapshot, releaseSnapshotClaim, snapshotNotFound,
} from './love.snapshots';
import type { LoveSearchResult } from './love.types';

export type LoveSearchConfirmation = { snapshotId: string; criteriaHash: string; expiresAt: string };

export type LoveSearchOutcome = {
  kind: 'results' | 'empty';
  snapshotId: string;
  reply: string;
  criteria: LoveSearchCriteria;
  results: LoveSearchResult[];
  engine: LoveEngineInfo;
  remainingSearches: number;
  followUp?: string;
};

/** Paramètres du moteur figés dans le snapshot, pour l'audit et la reproductibilité. */
export const ENGINE_PARAMS = { topK: TOP_K, lambdaMmr: LAMBDA_MMR_TOP4, maxPerCountry: MAX_PER_COUNTRY_TOP4, maxPerGoal: MAX_PER_GOAL_TOP4 } as const;

/** Étape 1 : proposition = snapshot `proposed`. Appelée par la route, jamais par la zone LLM. */
export async function proposeLoveSearch(
  userId: string, criteria: LoveSearchCriteria, conversationId?: string | null,
): Promise<LoveSearchConfirmation> {
  const hash = criteriaHash(criteria);
  const snapshot = await createProposedSnapshot({ userId, conversationId: conversationId ?? null, source: 'conversation', criteria, criteriaHash: hash });
  return { snapshotId: snapshot.id, criteriaHash: hash, expiresAt: snapshot.expiresAt.toISOString() };
}

const snapshotItems = (results: LoveSearchResult[]) => results.map((r) => ({
  candidateId: r.id, scoreRaw: r.raw ?? null, scoreDisplay: r.matchScore ?? null, confidence: r.confidence ?? null,
  reasons: r.reasons ?? [], breakdown: r.breakdown ?? null, unavailable: r.unavailable ?? null,
}));

/**
 * POST /love/search (recherche texte, lancée par l'utilisateur) : même moteur, et la liste
 * exacte devient un snapshot exécuté dont le client reçoit l'identifiant (actions, impressions).
 */
export async function runTextLoveSearch(userId: string, query: string) {
  const result = await searchLove(userId, query);
  const snapshot = await createExecutedSnapshot({
    userId, criteria: result.criteria, criteriaHash: criteriaHash(result.criteria),
    algorithmVersion: result.engine.algorithmVersion, policyVersion: result.engine.policyVersion,
    engineParams: ENGINE_PARAMS, items: snapshotItems(result.results),
  });
  loveSearchOutcomesTotal.inc({ outcome: result.results.length > 0 ? 'results' : 'empty' });
  result.results.forEach((_, index) => loveSnapshotItemsTotal.inc({ rank: rankBucket(index + 1) }));
  return { ...result, snapshotId: snapshot.id };
}

function writeSelection(userId: string, snapshotId: string, result: Awaited<ReturnType<typeof searchLoveWithCriteria>>) {
  return completeSnapshot(userId, snapshotId, {
    algorithmVersion: result.engine.algorithmVersion,
    policyVersion: result.engine.policyVersion,
    engineParams: ENGINE_PARAMS,
    items: snapshotItems(result.results),
  });
}

/** Étape 2 : action explicite de l'utilisateur. Seule voie de la conversation vers le moteur. */
export async function runConfirmedLoveSearch(userId: string, input: { snapshotId: string }): Promise<LoveSearchOutcome> {
  await assertLoveAdultUser(userId);
  const claimed = await claimProposedSnapshot(userId, input.snapshotId);
  if (!claimed) {
    const existing = await getOwnedSnapshot(userId, input.snapshotId);
    if (!existing) throw snapshotNotFound();
    // Proposition expirée, ou exécution abandonnée en route (bail dépassé) : rien n'a été produit.
    if (existing.status === 'proposed' || (existing.status === 'running' && existing.expiresAt.getTime() <= Date.now())) {
      throw new AppError(410, 'LOVE_SEARCH_PROPOSAL_EXPIRED', 'Cette proposition de recherche a expiré. Confirme à nouveau tes critères.');
    }
    throw AppError.conflict('Cette recherche a déjà été lancée.', 'LOVE_SEARCH_ALREADY_RUN');
  }

  let criteria: LoveSearchCriteria;
  try {
    criteria = validateCriteria(claimed.criteria as LoveSearchCriteria);
  } catch {
    await failSnapshot(userId, claimed.id, 'LOVE_CRITERIA_INVALID');
    throw AppError.badRequest('Critères de recherche invalides', 'LOVE_CRITERIA_INVALID');
  }

  // Le chemin legacy (flag off) facture déjà le quota search à chaque tour : pas de double débit.
  let quota: Awaited<ReturnType<typeof consumeLoveSearchQuotaRefundable>> | null = null;
  if (env.LOVE_RANKER_V2 !== 'off') {
    try {
      quota = await consumeLoveSearchQuotaRefundable(userId);
    } catch (error) {
      await releaseSnapshotClaim(userId, claimed.id);
      throw error;
    }
  }

  let result: Awaited<ReturnType<typeof searchLoveWithCriteria>>;
  try {
    result = await searchLoveWithCriteria(userId, criteria, { skipQuota: true });
  } catch (error) {
    if (error instanceof AppError && error.code === LOVE_ENGINE_UNAVAILABLE) {
      // Aucune sélection produite : quota rendu, proposition de nouveau utilisable.
      loveSearchOutcomesTotal.inc({ outcome: 'engine_unavailable' });
      await quota?.refund();
      await releaseSnapshotClaim(userId, claimed.id);
    } else {
      // Refus métier : aucune sélection produite non plus, le quota est rendu.
      loveSearchOutcomesTotal.inc({ outcome: 'failed' });
      await quota?.refund();
      await failSnapshot(userId, claimed.id, error instanceof AppError ? error.code : 'LOVE_SEARCH_FAILED');
    }
    throw error;
  }

  try {
    await writeSelection(userId, claimed.id, result);
  } catch (error) {
    // Liste non enregistrée : elle n'a pas été montrée. Quota rendu, proposition de nouveau utilisable.
    loveSearchOutcomesTotal.inc({ outcome: 'failed' });
    await quota?.refund();
    await releaseSnapshotClaim(userId, claimed.id);
    throw error;
  }

  // #350-c : dénominateurs des taux de rendu, de vue et d'acceptation par rang.
  loveSearchOutcomesTotal.inc({ outcome: result.results.length > 0 ? 'results' : 'empty' });
  result.results.forEach((_, index) => loveSnapshotItemsTotal.inc({ rank: rankBucket(index + 1) }));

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
    snapshotId: claimed.id,
    reply: replyForOutcome(count),
    criteria: returnedCriteria,
    results: result.results,
    engine: result.engine,
    remainingSearches: remaining ?? -1,
    followUp: count > 0 ? preferencesFollowUp(Boolean(criteria.communication ?? profile?.communication)) : undefined,
  };
}
