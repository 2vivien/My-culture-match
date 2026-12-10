import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { LIMITS } from './follow-suggestion.constants';
import { hashScore, jaccard } from './follow-suggestion.operators';
import type { SourceSets } from './follow-suggestion.retrieval.types';
import type { ViewerFeatures } from './follow-suggestion.types';

const ACCEPTED = 'ACCEPTED';
const idOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** S1 — amis d'amis : jusqu'à 500 lignes triées par fraîcheur, 200 candidats agrégés. */
async function fofSources(viewerId: string): Promise<SourceSets['fof']> {
  const followed = await db.select({ id: schema.follows.followingId }).from(schema.follows)
    .where(and(eq(schema.follows.followerId, viewerId), eq(schema.follows.status, ACCEPTED)))
    .limit(LIMITS.viewerFollows);
  if (followed.length === 0) return new Map();
  const rows = await db.select({ followerId: schema.follows.followerId, followingId: schema.follows.followingId })
    .from(schema.follows)
    .where(and(eq(schema.follows.status, ACCEPTED), inArray(schema.follows.followerId, followed.map((r) => r.id))))
    .orderBy(desc(schema.follows.updatedAt)).limit(LIMITS.fofRows);
  const found = new Map<string, { mutualCount: number; firstMutualId: string }>();
  for (const row of rows) {
    const entry = found.get(row.followingId) ?? { mutualCount: 0, firstMutualId: row.followerId };
    entry.mutualCount += 1;
    if (row.followerId < entry.firstMutualId) entry.firstMutualId = row.followerId;
    found.set(row.followingId, entry);
  }
  return new Map([...found.entries()]
    .sort((a, b) => b[1].mutualCount - a[1].mutualCount || idOrder(a[0], b[0]))
    .slice(0, LIMITS.fofCandidates));
}

/** S2 nouveaux profils, S3 tribus partagées, S4 pool affinité, S7 exploration déterministe. */
export async function graphSources(viewerId: string, viewer: ViewerFeatures): Promise<Omit<SourceSets, 'nearby' | 'event'>> {
  const [fof, newcomers, tribe, pool] = await Promise.all([
    fofSources(viewerId),
    db.select({ id: schema.users.id }).from(schema.users)
      .where(eq(schema.users.profileCompleted, true)).orderBy(desc(schema.users.createdAt)).limit(LIMITS.newcomers),
    viewer.tribeIds.length > 0
      ? db.select({ userId: schema.tribeMembers.userId }).from(schema.tribeMembers)
        .where(inArray(schema.tribeMembers.tribeId, [...viewer.tribeIds]))
        .orderBy(desc(schema.tribeMembers.joinedAt)).limit(LIMITS.sharedTribes)
      : Promise.resolve([] as Array<{ userId: string }>),
    db.select({ id: schema.users.id, values: schema.users.values, languages: schema.users.languages })
      .from(schema.users).where(eq(schema.users.profileCompleted, true))
      .orderBy(sql`${schema.users.lastLoginAt} DESC NULLS LAST`).limit(LIMITS.pool),
  ]);
  const affinity = (row: typeof pool[number]) => jaccard(row.values, viewer.values) + jaccard(row.languages, viewer.languages);
  const poolIds = [...pool].sort((a, b) => affinity(b) - affinity(a) || idOrder(a.id, b.id))
    .slice(0, LIMITS.poolRanked).map((row) => row.id);
  // S7 puise dans le pool S4 hors du top 100 : exploration réellement distincte, jamais Math.random.
  const shortlist = new Set(poolIds);
  const exploration = pool.filter((row) => !shortlist.has(row.id))
    .sort((a, b) => hashScore(viewerId, b.id) - hashScore(viewerId, a.id) || idOrder(a.id, b.id))
    .slice(0, LIMITS.exploration).map((row) => row.id);
  return {
    fof, newcomer: newcomers.map((row) => row.id), tribe: tribe.map((row) => row.userId),
    pool: poolIds, exploration,
  };
}
