import { asc, gt } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { redis } from '../../../infrastructure/redis';
import { communityQualityPagesTotal } from '../../../infrastructure/monitoring/metrics';
import { logger } from '../../../middleware/logger';
import { recomputeQualityForTribes } from './community-quality.aggregate';

/** Plafond dur : au plus 200 tribus par exécution nocturne, avec curseur stable par id. */
export const QUALITY_PAGE_SIZE = 200;
const CURSOR_KEY = 'community:quality:cursor';

/** Page bornée + curseur : le volume en mémoire ne dépend pas du nombre total de tribus. */
export async function recomputeCommunityQuality(now = new Date(), pageSize = QUALITY_PAGE_SIZE): Promise<number> {
  const cursor = await redis.get(CURSOR_KEY);
  const rows = await db.select({ id: schema.tribes.id }).from(schema.tribes)
    .where(cursor ? gt(schema.tribes.id, cursor) : undefined)
    .orderBy(asc(schema.tribes.id)).limit(pageSize);
  if (rows.length === 0) { await redis.del(CURSOR_KEY); return 0; }

  const ids = rows.map((r) => r.id);
  const count = await recomputeQualityForTribes(ids, now);
  await redis.set(CURSOR_KEY, ids[ids.length - 1]!);
  communityQualityPagesTotal.inc();
  if (rows.length === pageSize) logger.warn({ processed: count, cursor, nextCursor: ids[ids.length - 1] }, 'agrégat qualité : page complète, reprise au prochain run');
  return count;
}
