import { sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { logger } from '../../middleware/logger';
import { isProductEvent, sanitizeProperties, type ProductEvent } from './product-events.policy';

/** Écriture best-effort : l'instrumentation ne doit jamais casser une route produit. */
export async function recordProductEvent(userId: string | null, event: string, properties: unknown): Promise<void> {
  if (!isProductEvent(event)) return;
  try {
    await db.insert(schema.productEvents).values({ userId, event, properties: sanitizeProperties(event, properties) });
  } catch (err) {
    logger.warn({ event, err: { message: String(err) } }, 'product_events : écriture ignorée');
  }
}

/**
 * Rétention : une passe bornée à `batchSize` lignes par exécution, comme `cleanupLoveEvents` (crons.ts).
 * Pas de RETURNING en mémoire : la cron quotidienne reprend là où elle s'est arrêtée le lendemain.
 */
export async function purgeProductEvents(days = 90, batchSize = 1000): Promise<number> {
  const cutoff = new Date(Date.now() - days * 864e5);
  const result = await db.execute(sql`
    DELETE FROM product_events WHERE id IN (
      SELECT id FROM product_events WHERE created_at < ${cutoff} LIMIT ${batchSize}
    )
  `);
  return Number((result as unknown as { rowCount?: number }).rowCount ?? 0);
}

export type { ProductEvent };
