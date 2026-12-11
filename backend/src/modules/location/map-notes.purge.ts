import { sql } from 'drizzle-orm';
import { db } from '../../infrastructure/database';

/** Une passe bornée à 1000 lignes, comme la purge de `love_events` (crons.ts). */
export const MAP_NOTES_PURGE_BATCH = 1000;

/** Suppression définitive et bornée des notes expirées, par lots : la cron reprend là où elle s'est arrêtée. */
export async function cleanupExpiredMapNotes(batchSize = MAP_NOTES_PURGE_BATCH): Promise<number> {
  const cutoff = new Date().toISOString();
  const result = await db.execute(sql`DELETE FROM map_notes WHERE id IN (SELECT id FROM map_notes WHERE expires_at < ${cutoff} LIMIT ${batchSize})`);
  // postgres-js expose `count` pour les DML (pas `rowCount`).
  return Number((result as unknown as { count?: number }).count ?? 0);
}
