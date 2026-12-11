import { sql } from 'drizzle-orm';
import { db } from '../../infrastructure/database';

/** Une passe bornée à 1000 lignes, exactement comme `map-notes.cleanup` (crons.ts). */
export const MAP_CHECKINS_PURGE_BATCH = 1000;

/** Purge définitivement les présences expirées, par lots : la sécurité ne dépend jamais de ce job. */
export async function cleanupExpiredMapCheckins(batchSize = MAP_CHECKINS_PURGE_BATCH): Promise<number> {
  const cutoff = new Date().toISOString();
  const result = await db.execute(sql`DELETE FROM map_checkins WHERE user_id IN (SELECT user_id FROM map_checkins WHERE expires_at < ${cutoff} LIMIT ${batchSize})`);
  // postgres-js expose `count` pour les DML (pas `rowCount`).
  return Number((result as unknown as { count?: number }).count ?? 0);
}
