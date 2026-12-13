/** Préchargement borné des signaux de paire pour le pool V2 (2 requêtes, pas de N+1). */
import { and, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db, schema } from '../../infrastructure/database';
import { logger } from '../../middleware/logger';
import { EVENT_RETENTION_DAYS } from './love.config';
import { commScore, exchangesByCandidate, EXPOSURE_EVENT_TYPE, noveltyScore, type ExchangeCounts } from './love.pair-signals';
import type { PairContext } from './love.types';

/**
 * Historique réel du demandeur : expositions (sélections exécutées, #350, et anciennes love_events) + messages des conversations 1:1.
 * love_matches ne peut pas servir ici : ses candidats sont exclus avant scoring
 * (love.admissibility.ts). Les IN sur les ids du pool, la fenêtre de 90 jours et les LIMIT
 * bornent les deux requêtes (index love_events_user_created_idx / conversation_participants_user_idx
 * / messages_convo_idx). `null` = historique indisponible ⇒ renormalisation.
 */
async function loadExposures(viewerId: string, ids: string[], cutoff: Date): Promise<Map<string, number>> {
  // #350-a : une exposition = une personne renvoyée dans une sélection exécutée (matching_snapshot_items),
  // plus l'historique figé des anciennes « impressions » de love_events (plus écrites, purgées à 90 jours).
  const [history, returned] = await Promise.all([
    db.select({ candidateId: schema.loveEvents.candidateId, count: sql<number>`count(*)::int` }).from(schema.loveEvents).where(and(
      eq(schema.loveEvents.userId, viewerId),
      inArray(schema.loveEvents.candidateId, ids),
      eq(schema.loveEvents.eventType, EXPOSURE_EVENT_TYPE),
      gte(schema.loveEvents.createdAt, cutoff),
    )).groupBy(schema.loveEvents.candidateId).limit(ids.length),
    db.select({ candidateId: schema.matchingSnapshotItems.candidateId, count: sql<number>`count(*)::int` }).from(schema.matchingSnapshotItems)
      .innerJoin(schema.matchingSnapshots, eq(schema.matchingSnapshots.id, schema.matchingSnapshotItems.snapshotId))
      .where(and(
        eq(schema.matchingSnapshots.userId, viewerId),
        eq(schema.matchingSnapshots.status, 'executed'),
        inArray(schema.matchingSnapshotItems.candidateId, ids),
        gte(schema.matchingSnapshots.executedAt, cutoff),
      )).groupBy(schema.matchingSnapshotItems.candidateId).limit(ids.length),
  ]);
  const exposures = new Map<string, number>();
  for (const r of [...history, ...returned]) exposures.set(r.candidateId, (exposures.get(r.candidateId) ?? 0) + r.count);
  return exposures;
}

async function loadExchanges(viewerId: string, ids: string[], cutoff: Date): Promise<Map<string, ExchangeCounts>> {
  const mine = alias(schema.conversationParticipants, 'mine');
  const other = alias(schema.conversationParticipants, 'other');
  const rows = await db.select({
    candidateId: other.userId,
    senderId: schema.messages.senderId,
    count: sql<number>`count(*)::int`,
  }).from(mine)
    .innerJoin(other, and(eq(other.conversationId, mine.conversationId), ne(other.userId, viewerId)))
    .innerJoin(schema.conversations, and(
      eq(schema.conversations.id, mine.conversationId), eq(schema.conversations.isGroup, false),
    ))
    .innerJoin(schema.messages, and(
      eq(schema.messages.conversationId, mine.conversationId), gte(schema.messages.createdAt, cutoff),
    ))
    .where(and(eq(mine.userId, viewerId), inArray(other.userId, ids)))
    .groupBy(other.userId, schema.messages.senderId)
    .limit(ids.length * 2);
  return exchangesByCandidate(rows, viewerId);
}

export async function loadPairContexts(
  viewerId: string, candidateIds: string[], now: Date = new Date(),
): Promise<Map<string, PairContext> | null> {
  const contexts = new Map<string, PairContext>();
  if (candidateIds.length === 0) return contexts;
  const cutoff = new Date(now.getTime() - EVENT_RETENTION_DAYS * 86400_000);
  try {
    const [exposures, exchanges] = await Promise.all([
      loadExposures(viewerId, candidateIds, cutoff),
      loadExchanges(viewerId, candidateIds, cutoff),
    ]);
    for (const id of candidateIds) {
      const counts = exchanges.get(id);
      contexts.set(id, {
        comm: counts ? commScore(counts.outgoing, counts.incoming) : null,
        novelty: noveltyScore(exposures.get(id) ?? 0),
      });
    }
    return contexts;
  } catch (error) {
    logger.warn({ err: { message: error instanceof Error ? error.message : String(error) } }, 'love : historique de paire indisponible');
    return null;
  }
}
