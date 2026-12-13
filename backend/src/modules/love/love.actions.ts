/**
 * #347 — Actions Love prises depuis une sélection (snapshot exécuté). Hors zone LLM.
 *
 * - La cible doit figurer dans le snapshot de l'utilisateur, encore valable (7 jours).
 * - Une clé d'idempotence rend la même réponse à chaque rejeu, même après redémarrage.
 * - Tout s'écrit dans une transaction, sous le verrou de paire : registre, transition
 *   (love_matches, conversation, notifications) et événement de feedback. Les effets hors base
 *   (Redis, temps réel) partent après le commit.
 */
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { loveFeedbackEventsTotal, rankBucket } from '../../infrastructure/monitoring/metrics';
import { recordPairFeedback } from './love.feedback';
import { getOwnedSnapshot, SNAPSHOT_ACTION_TTL_MS, snapshotNotFound } from './love.snapshots';
import { LOVE_ACTION_KINDS, type LoveAction, type LoveActionOutcome } from './love.snapshots.schema';
import {
  applySwipeTx, assertSwipeAllowed, finalizeSwipe, pairLock, runSwipeTransaction, type SwipeTx, type SwipeTxResult,
} from './love.swipe';

export const loveActionSchema = z.object({
  candidateId: z.string().trim().min(1).max(64),
  action: z.enum(LOVE_ACTION_KINDS),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();
export type LoveActionInput = z.infer<typeof loveActionSchema>;

export type LoveActionResponse = LoveActionOutcome & { replayed: boolean };

export const snapshotExpired = () => new AppError(410, 'SNAPSHOT_EXPIRED', 'Cette sélection a expiré : relance une recherche');
export const candidateNotInSnapshot = () => AppError.notFound('Cette personne ne fait pas partie de la sélection', 'CANDIDATE_NOT_IN_SNAPSHOT');
export const idempotencyKeyReused = () =>
  AppError.conflict('Cette clé a déjà servi pour une autre action', 'IDEMPOTENCY_KEY_REUSED');

const FEEDBACK_EVENT = { accept: 'accept', pass: 'pass', defer: 'defer' } as const;

/** État existant d'une paire déjà tranchée (par cette route ou par l'ancien /love/swipe). */
async function existingDecision(tx: SwipeTx, userId: string, candidateId: string, base: Omit<LoveActionOutcome, 'state' | 'matched' | 'conversationId'>): Promise<LoveActionOutcome | null> {
  const [row] = await tx.select().from(schema.loveMatches)
    .where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.candidateId, candidateId))).limit(1);
  if (!row) return null;
  return { ...base, state: 'already_decided', matched: row.isMutual, ...(row.conversationId ? { conversationId: row.conversationId } : {}) };
}

function outcomeFrom(base: Omit<LoveActionOutcome, 'state' | 'matched' | 'conversationId'>, result: SwipeTxResult | null): LoveActionOutcome {
  if (!result) return { ...base, state: 'deferred', matched: false };
  if (result.outcome === 'matched') return { ...base, state: 'matched', matched: true, conversationId: result.conversationId };
  return { ...base, state: result.outcome === 'passed' ? 'passed' : 'request_sent', matched: false };
}

export async function runLoveSnapshotAction(userId: string, snapshotId: string, input: LoveActionInput, now = new Date()): Promise<LoveActionResponse> {
  const { candidateId, action, idempotencyKey } = input;
  // Inconnu ou appartenant à un autre : même réponse (404), rien n'est écrit.
  const snapshot = await getOwnedSnapshot(userId, snapshotId);
  const executedAt = snapshot?.status === 'executed' ? snapshot.executedAt : null;
  if (!snapshot || !executedAt) throw snapshotNotFound();
  const [item] = await db.select().from(schema.matchingSnapshotItems).where(and(
    eq(schema.matchingSnapshotItems.snapshotId, snapshotId), eq(schema.matchingSnapshotItems.candidateId, candidateId),
  )).limit(1);

  const base = { action, snapshotId, candidateId };
  const findByKey = (exec: Pick<typeof db, 'select'>) => exec.select().from(schema.loveActions)
    .where(and(eq(schema.loveActions.userId, userId), eq(schema.loveActions.idempotencyKey, idempotencyKey))).limit(1);
  const replayOf = (previous: LoveAction): LoveActionResponse => {
    if (previous.snapshotId !== snapshotId || previous.candidateId !== candidateId || previous.action !== action) throw idempotencyKeyReused();
    return { ...previous.outcome, replayed: true };
  };

  // 1. Rejeu : même clé = même réponse, quel que soit l'état actuel (même après expiration ou blocage).
  const [known] = await findByKey(db);
  if (known) return replayOf(known);

  // 2. Nouvelle action : la cible et la fraîcheur de la sélection sont exigées.
  if (executedAt.getTime() + SNAPSHOT_ACTION_TTL_MS <= now.getTime()) throw snapshotExpired();
  if (!item) throw candidateNotInSnapshot();
  // 3. Revalidation au moment de l'action : âge, blocage, consentement, éligibilité. Faite avant
  //    d'ouvrir la transaction : ces lectures utilisent le pool, et une transaction qui attend le
  //    verrou de paire ne doit pas en réclamer une seconde connexion (épuisement du pool).
  await assertSwipeAllowed(userId, candidateId, action === 'accept' ? 'like' : 'pass');

  let swipeResult: SwipeTxResult | null = null;
  const response = await runSwipeTransaction(async (tx, ctx): Promise<LoveActionResponse> => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${pairLock(userId, candidateId)}))`);
    // Requête concurrente avec la même clé : la première a pu valider pendant l'attente du verrou.
    const [previous] = await findByKey(tx);
    if (previous) return replayOf(previous);

    // 4. Paire déjà tranchée (autre clé, ou ancien /love/swipe) : on renvoie l'état, sans doublon.
    let outcome: LoveActionOutcome | null = null;
    if (action !== 'defer') {
      const [decided] = await tx.select().from(schema.loveActions).where(and(
        eq(schema.loveActions.userId, userId), eq(schema.loveActions.candidateId, candidateId), inArray(schema.loveActions.action, ['accept', 'pass']),
      )).limit(1);
      if (decided) return { ...decided.outcome, action, snapshotId, state: 'already_decided', replayed: false };
      outcome = await existingDecision(tx, userId, candidateId, base);
      if (!outcome) {
        // #347 : le score enregistré est celui que la personne a vu (V2), pas compatLove.
        swipeResult = await applySwipeTx(tx, ctx, userId, candidateId, action === 'accept' ? 'like' : 'pass', item.scoreDisplay ?? 0);
      }
    }
    outcome ??= outcomeFrom(base, swipeResult);

    // Une paire déjà tranchée (ancien /love/swipe) ne change pas d'état : aucun événement, sinon un
    // « passer » après un like compterait comme un pass dans l'entonnoir et dans le label du jeu de données.
    if (outcome.state !== 'already_decided') {
      const written = await tx.insert(schema.matchingFeedbackEvents).values({
        userId, snapshotId, candidateId, rank: item.rank, event: FEEDBACK_EVENT[action], source: 'ui', reportedBy: 'server',
        idempotencyKey: `action:${idempotencyKey}`, algorithmVersion: snapshot.algorithmVersion,
      }).onConflictDoNothing().returning({ id: schema.matchingFeedbackEvents.id });
      if (written.length > 0) loveFeedbackEventsTotal.inc({ event: FEEDBACK_EVENT[action], reported_by: 'server', rank: rankBucket(item.rank) });
    }
    // #350-a : transition réelle dans love_matches, rattachée à ce snapshot (et au dernier snapshot de l'autre en cas de match).
    if (swipeResult && (outcome.state === 'request_sent' || outcome.state === 'matched')) {
      await recordPairFeedback(tx, userId, candidateId, outcome.state, { snapshotId });
      if (outcome.state === 'matched') await recordPairFeedback(tx, candidateId, userId, 'matched');
    }
    // Une décision déjà prise ailleurs n'occupe pas l'index unique (accept/pass) : seul l'état est rendu.
    if (outcome.state !== 'already_decided') {
      await tx.insert(schema.loveActions).values({ userId, snapshotId, candidateId, action, idempotencyKey, outcome });
    }
    return { ...outcome, replayed: false };
  });

  if (swipeResult && !response.replayed) {
    await finalizeSwipe(userId, candidateId, action === 'accept' ? 'like' : 'pass', swipeResult, 'snapshot');
  }
  return response;
}
