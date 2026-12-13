import { sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { logger } from '../../middleware/logger';
import { isProductEvent, sanitizeProperties, type ProductEvent } from './product-events.policy';
import { affectedRows } from '../temporal-messages/temporal.drain';

/** Écriture best-effort : l'instrumentation ne doit jamais casser une route produit. */
export async function recordProductEvent(userId: string | null, event: string, properties: unknown): Promise<void> {
  if (!isProductEvent(event)) return;
  try {
    await db.insert(schema.productEvents).values({ userId, event, properties: sanitizeProperties(event, properties) });
  } catch (err) {
    logger.warn({ event, err: { message: String(err) } }, 'product_events : écriture ignorée');
  }
}

/** Plafond de lots et budget de temps d'une passe de purge quotidienne (#369). */
export const PRODUCT_EVENTS_PURGE_MAX_BATCHES = 50;
export const PRODUCT_EVENTS_PURGE_BUDGET_MS = 50_000;

/**
 * Rétention (#369) : le driver PostgreSQL renvoie `count` sur les DELETE exécutés
 * (jamais `rowCount`, lu à tort jusqu'ici : le compteur valait toujours 0).
 * Les lots pleins sont rattrapés dans la même passe, bornés par un nombre maximal
 * de lots et un budget de temps ; au-delà, le retard restant est journalisé.
 */
export async function purgeProductEvents(days = 90, batchSize = 1000, budgetMs = PRODUCT_EVENTS_PURGE_BUDGET_MS): Promise<number> {
  const cutoff = new Date(Date.now() - days * 864e5);
  const startedAt = Date.now();
  let deleted = 0;
  let saturated = false;
  for (let batch = 0; batch < PRODUCT_EVENTS_PURGE_MAX_BATCHES; batch++) {
    const result = await db.execute(sql`
      DELETE FROM product_events WHERE id IN (
        SELECT id FROM product_events WHERE created_at < ${cutoff} LIMIT ${batchSize}
      )
    `);
    const n = affectedRows(result);
    deleted += n;
    if (n < batchSize) break;
    if (batch === PRODUCT_EVENTS_PURGE_MAX_BATCHES - 1 || Date.now() - startedAt >= budgetMs) {
      saturated = true;
      break;
    }
  }
  if (saturated) {
    // Budget épuisé sur un lot plein : il reste des lignes à purger lors de la prochaine passe.
    logger.warn({ deleted, batchSize, days, signal: 'product_events_purge_backlog' }, 'product_events : purge retardée, budget épuisé sur lot complet');
  } else {
    logger.info({ deleted, batchSize, days, signal: 'product_events_purge' }, 'product_events : purge effectuée');
  }
  return deleted;
}

export type { ProductEvent };
