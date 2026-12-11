import { sql } from 'drizzle-orm';
import { db } from '../../infrastructure/database';

/** Une passe bornée à 1000 lignes, comme `map-checkins.cleanup` (crons.ts). */
export const MAP_SHARE_LINKS_PURGE_BATCH = 1000;

/**
 * Purge sur `expires_at` uniquement : un lien révoqué mais non expiré est conservé.
 * La consultation vérifie toujours expiry + révocation en lecture, même sans purge.
 */
export async function cleanupExpiredMapShareLinks(batchSize = MAP_SHARE_LINKS_PURGE_BATCH): Promise<number> {
  const cutoff = new Date().toISOString();
  const result = await db.execute(sql`DELETE FROM map_share_links WHERE id IN (SELECT id FROM map_share_links WHERE expires_at < ${cutoff} LIMIT ${batchSize})`);
  // postgres-js expose `count` pour les DML (pas `rowCount`).
  return Number((result as unknown as { count?: number }).count ?? 0);
}
