import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { buildUserProfileVector } from './profile-vector';

type UserVectorInput = Parameters<typeof buildUserProfileVector>[0] & { id: string };

/** Prépare les lignes à upsert ; fonction pure, déterministe, sans embedding sémantique inventé. */
export function buildVectorRows(users: readonly UserVectorInput[], now = new Date()) {
  return users.map((u) => ({ userId: u.id, vector: buildUserProfileVector(u), updatedAt: now }));
}

/** Batch incrémental : uniquement les profils modifiés depuis leur dernier vecteur, par lots de 500. */
export async function recomputeStaleProfileVectors(batchSize = 500): Promise<number> {
  let total = 0;
  for (;;) {
    const users = await db.select({
      id: schema.users.id, roots: schema.users.roots, values: schema.users.values, languages: schema.users.languages,
      ethnicity: schema.users.ethnicity, country: schema.users.country, region: schema.users.region,
    }).from(schema.users)
      .leftJoin(schema.userProfileVectors, eq(schema.userProfileVectors.userId, schema.users.id))
      .where(and(eq(schema.users.profileCompleted, true),
        or(isNull(schema.userProfileVectors.userId), lt(schema.userProfileVectors.updatedAt, schema.users.updatedAt))))
      .limit(batchSize);
    if (users.length === 0) break;
    await db.insert(schema.userProfileVectors).values(buildVectorRows(users))
      .onConflictDoUpdate({ target: schema.userProfileVectors.userId,
        set: { vector: sql`excluded.vector`, updatedAt: sql`excluded.updated_at` } });
    total += users.length;
    if (users.length < batchSize) break;
  }
  return total;
}
