import { and, asc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { logger } from '../../middleware/logger';
import { buildUserProfileVector } from './profile-vector';

/** 20 passes × 500 profils = 10 000 profils maximum par run nightly. */
export const MAX_VECTOR_PASSES = 20;

type UserVectorInput = Parameters<typeof buildUserProfileVector>[0] & { id: string };

/** Prépare les lignes à upsert ; fonction pure, déterministe, sans embedding sémantique inventé. */
export function buildVectorRows(users: readonly UserVectorInput[], now = new Date()) {
  return users.map((u) => ({ userId: u.id, vector: buildUserProfileVector(u), updatedAt: now }));
}

/** Progression nulle : même page qu'à la passe précédente (le stale ne se résorbe pas). */
export function isStalledVectorPage(ids: readonly string[], previousIds: readonly string[] | null): boolean {
  return previousIds !== null && ids.length === previousIds.length && ids.every((id, i) => id === previousIds[i]);
}

/** Batch incrémental borné : ORDER BY stable, 20 passes max, arrêt sur progression nulle. */
export async function recomputeStaleProfileVectors(batchSize = 500, maxPasses = MAX_VECTOR_PASSES): Promise<number> {
  let total = 0;
  let previousIds: string[] | null = null;
  for (let pass = 0; pass < maxPasses; pass++) {
    const users = await db.select({
      id: schema.users.id, roots: schema.users.roots, values: schema.users.values, languages: schema.users.languages,
      ethnicity: schema.users.ethnicity, country: schema.users.country, region: schema.users.region,
    }).from(schema.users)
      .leftJoin(schema.userProfileVectors, eq(schema.userProfileVectors.userId, schema.users.id))
      .where(and(eq(schema.users.profileCompleted, true),
        or(isNull(schema.userProfileVectors.userId), lt(schema.userProfileVectors.updatedAt, schema.users.updatedAt))))
      .orderBy(asc(schema.users.id))
      .limit(batchSize);
    const ids = users.map((u) => u.id);
    if (ids.length === 0) break;
    if (isStalledVectorPage(ids, previousIds)) {
      logger.warn({ pass, total, ids }, 'batch vecteurs : stale non résorbé, arrêt du run');
      break;
    }
    await db.insert(schema.userProfileVectors).values(buildVectorRows(users))
      .onConflictDoUpdate({ target: schema.userProfileVectors.userId,
        set: { vector: sql`excluded.vector`, updatedAt: sql`excluded.updated_at` } });
    total += ids.length;
    if (ids.length < batchSize) break;
    previousIds = ids;
  }
  return total;
}
