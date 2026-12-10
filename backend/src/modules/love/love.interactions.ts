/** Préchargement borné des signaux de paire pour le pool V2 (une requête, pas de N+1). */
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { logger } from '../../middleware/logger';
import { EVENT_RETENTION_DAYS } from './love.config';
import { noveltyScore } from './love.pair-signals';
import type { PairContext } from './love.types';

/**
 * Historique d'exposition du demandeur : love_events (impressions de Suggestions/Recherche).
 * love_matches ne peut pas servir ici : ses candidats sont exclus avant scoring
 * (love.admissibility.ts). La fenêtre de 90 jours et le IN sur les ids du pool bornent la requête
 * (index love_events_user_created_idx) ; `null` = historique indisponible ⇒ renormalisation.
 */
export async function loadPairContexts(
  viewerId: string, candidateIds: string[], now: Date = new Date(),
): Promise<Map<string, PairContext> | null> {
  const contexts = new Map<string, PairContext>();
  if (candidateIds.length === 0) return contexts;
  const cutoff = new Date(now.getTime() - EVENT_RETENTION_DAYS * 86400_000);
  try {
    const rows = await db.select({
      candidateId: schema.loveEvents.candidateId,
      count: sql<number>`count(*)::int`,
    }).from(schema.loveEvents).where(and(
      eq(schema.loveEvents.userId, viewerId),
      inArray(schema.loveEvents.candidateId, candidateIds),
      gte(schema.loveEvents.createdAt, cutoff),
    )).groupBy(schema.loveEvents.candidateId).limit(candidateIds.length);
    const exposures = new Map(rows.map((r) => [r.candidateId, r.count]));
    for (const id of candidateIds) {
      contexts.set(id, { comm: null, novelty: noveltyScore(exposures.get(id) ?? 0) });
    }
    return contexts;
  } catch (error) {
    logger.warn({ err: { message: error instanceof Error ? error.message : String(error) } }, 'love : historique d’exposition indisponible');
    return null;
  }
}
