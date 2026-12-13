/**
 * #350-a — Événements de feedback serveur, rattachés au snapshot qui a montré la personne.
 *
 * Source de vérité de ce que le moteur a renvoyé : `matching_snapshot_items` (pas d'événement).
 * Ici, seulement ce qui s'est réellement passé ensuite (demande envoyée, match, expiration,
 * blocage, signalement). Le rang et la version d'algorithme viennent toujours de l'item du
 * snapshot, jamais du client. Une clé d'idempotence par (événement, snapshot, candidat) : un
 * rejeu n'ajoute aucune ligne.
 */
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { loveFeedbackEventsTotal, loveFeedbackRejectedTotal, rankBucket } from '../../infrastructure/monitoring/metrics';
import { logger } from '../../middleware/logger';
import type { MATCHING_FEEDBACK_EVENTS, MATCHING_FEEDBACK_SOURCES } from './love.snapshots.schema';

/** Fenêtre de rattachement d'un événement serveur au dernier snapshot contenant la paire. */
export const FEEDBACK_LOOKBACK_DAYS = 30;

export type FeedbackEvent = (typeof MATCHING_FEEDBACK_EVENTS)[number];
export type ServerFeedbackEvent = Extract<FeedbackEvent, 'request_sent' | 'matched' | 'expired' | 'block' | 'report'>;
type Writer = Pick<typeof db, 'select' | 'insert'>;

type Anchor = { snapshotId: string; rank: number; algorithmVersion: string | null };

/** Dernier snapshot exécuté du demandeur, sur 30 jours, qui contenait ce candidat. */
export async function latestSnapshotWith(writer: Writer, viewerId: string, candidateId: string, now = new Date()): Promise<Anchor | null> {
  const since = new Date(now.getTime() - FEEDBACK_LOOKBACK_DAYS * 86_400_000);
  const [row] = await writer.select({
    snapshotId: schema.matchingSnapshots.id, rank: schema.matchingSnapshotItems.rank, algorithmVersion: schema.matchingSnapshots.algorithmVersion,
  }).from(schema.matchingSnapshotItems)
    .innerJoin(schema.matchingSnapshots, eq(schema.matchingSnapshots.id, schema.matchingSnapshotItems.snapshotId))
    .where(and(
      eq(schema.matchingSnapshots.userId, viewerId), eq(schema.matchingSnapshots.status, 'executed'),
      eq(schema.matchingSnapshotItems.candidateId, candidateId), gte(schema.matchingSnapshots.executedAt, since),
    ))
    .orderBy(desc(schema.matchingSnapshots.executedAt)).limit(1);
  return row ?? null;
}

async function anchorIn(writer: Writer, snapshotId: string, candidateId: string): Promise<Anchor | null> {
  const [row] = await writer.select({
    snapshotId: schema.matchingSnapshots.id, rank: schema.matchingSnapshotItems.rank, algorithmVersion: schema.matchingSnapshots.algorithmVersion,
  }).from(schema.matchingSnapshotItems)
    .innerJoin(schema.matchingSnapshots, eq(schema.matchingSnapshots.id, schema.matchingSnapshotItems.snapshotId))
    .where(and(eq(schema.matchingSnapshotItems.snapshotId, snapshotId), eq(schema.matchingSnapshotItems.candidateId, candidateId))).limit(1);
  return row ?? null;
}

/**
 * Enregistre un événement serveur pour la paire (viewer → candidat). Sans snapshot connu, il est
 * rattaché au dernier snapshot exécuté contenant la paire ; sans snapshot du tout, il est compté
 * comme non rattaché et rien n'est écrit (pas de ligne sans rang d'origine).
 */
export async function recordPairFeedback(
  writer: Writer, viewerId: string, candidateId: string, event: ServerFeedbackEvent,
  options: { snapshotId?: string; source?: (typeof MATCHING_FEEDBACK_SOURCES)[number]; now?: Date } = {},
): Promise<boolean> {
  const anchor = options.snapshotId
    ? await anchorIn(writer, options.snapshotId, candidateId)
    : await latestSnapshotWith(writer, viewerId, candidateId, options.now);
  if (!anchor) {
    loveFeedbackRejectedTotal.inc({ event, reason: 'no_snapshot' });
    return false;
  }
  const inserted = await writer.insert(schema.matchingFeedbackEvents).values({
    userId: viewerId, snapshotId: anchor.snapshotId, candidateId, rank: anchor.rank, event,
    source: options.source ?? (event === 'expired' ? 'system' : 'ui'), reportedBy: 'server',
    idempotencyKey: `${event}:${anchor.snapshotId}:${candidateId}`, algorithmVersion: anchor.algorithmVersion,
  }).onConflictDoNothing().returning({ id: schema.matchingFeedbackEvents.id });
  if (inserted.length > 0) loveFeedbackEventsTotal.inc({ event, reported_by: 'server', rank: rankBucket(anchor.rank) });
  return inserted.length > 0;
}

/** Variante hors transaction, après coup : un échec n'annule jamais l'action de l'utilisateur. */
export async function recordPairFeedbackSafely(viewerId: string, candidateId: string, event: ServerFeedbackEvent): Promise<void> {
  try {
    await recordPairFeedback(db, viewerId, candidateId, event);
  } catch (err) {
    logger.warn({ err: { message: err instanceof Error ? err.message : String(err) }, event }, 'feedback Love non enregistré');
  }
}

/**
 * Demandes arrivées à expiration (LOVE_REQUEST_TTL_DAYS) sans réponse : événement `expired`
 * pour l'expéditeur. Passe quotidienne sur une fenêtre de 2 jours après l'échéance ; la clé
 * d'idempotence absorbe le recouvrement entre deux passes.
 */
export async function recordExpiredLoveRequests(now: Date = new Date(), ttlDays: number, batch = 1000): Promise<number> {
  const deadline = new Date(now.getTime() - ttlDays * 86_400_000);
  const from = new Date(deadline.getTime() - 2 * 86_400_000);
  const rows = await db.execute(sql`
    SELECT m.user_id AS sender, m.candidate_id AS recipient FROM love_matches m
    WHERE m.action = 'like' AND m.is_mutual = false AND m.created_at > ${from.toISOString()} AND m.created_at <= ${deadline.toISOString()}
      AND NOT EXISTS (SELECT 1 FROM love_matches r WHERE r.user_id = m.candidate_id AND r.candidate_id = m.user_id)
    LIMIT ${batch}`) as unknown as Array<{ sender: string; recipient: string }>;
  let recorded = 0;
  for (const row of rows) {
    if (await recordPairFeedback(db, row.sender, row.recipient, 'expired', { source: 'system', now })) recorded += 1;
  }
  return recorded;
}
