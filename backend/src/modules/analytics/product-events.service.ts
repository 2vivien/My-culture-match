import { lt } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { logger } from '../../middleware/logger';
import { isProductEvent, sanitizeProperties, type ProductEvent } from './product-events.policy';

/** Écriture best-effort : l'instrumentation ne doit jamais casser une route produit. */
export async function recordProductEvent(userId: string | null, event: string, properties: unknown): Promise<void> {
  if (!isProductEvent(event)) return;
  try {
    await db.insert(schema.productEvents).values({ userId, event, properties: sanitizeProperties(properties) });
  } catch (err) {
    logger.warn({ event, err: { message: String(err) } }, 'product_events : écriture ignorée');
  }
}

/** Rétention : purge bornée des événements plus anciens que `days`. */
export async function purgeProductEvents(days = 90): Promise<number> {
  const cutoff = new Date(Date.now() - days * 864e5);
  const rows = await db.delete(schema.productEvents).where(lt(schema.productEvents.createdAt, cutoff)).returning({ id: schema.productEvents.id });
  return rows.length;
}

export type { ProductEvent };
