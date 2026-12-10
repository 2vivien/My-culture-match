import { and, desc, eq, gt, gte, inArray, isNull } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { redis } from '../../../infrastructure/redis';
import { CELEBRITY_FOLLOWER_THRESHOLD, followingKey } from '../../feed/fanout';
import { mergeFollowingCandidates, pairsFromWithScores } from '../../feed/following.merge';
import { readablePostCondition } from '../../tribes/tribes.access';
import { normTokens } from '../community/normalize';
import type { FeedConfig, FeedSource } from '../config/feed.config';
import type { CandidateRef } from './feed-candidates';

type Sources = Partial<Record<FeedSource, CandidateRef[]>>;
const ref = (id: string, originalPostId: string | null) => ({ id, originalPostId });

/** Retrieval V1.5 : 5 sources bornées, une passe SQL groupée par source (ADR-008). */
export async function fetchFeedSourceIds(userId: string, values: readonly string[], languages: readonly string[], cfg: FeedConfig): Promise<Sources> {
  const since = new Date(Date.now() - cfg.windowDays * 864e5);
  const trendingSince = new Date(Date.now() - cfg.trendingHours * 3600e3);
  const [pushed, popular, memberships] = await Promise.all([
    redis.zrevrange(followingKey(userId), 0, cfg.caps.following - 1, 'WITHSCORES'),
    db.select({ id: schema.users.id }).from(schema.follows).innerJoin(schema.users, eq(schema.users.id, schema.follows.followingId))
      .where(and(eq(schema.follows.followerId, userId), eq(schema.follows.status, 'ACCEPTED'), gte(schema.users.followersCount, CELEBRITY_FOLLOWER_THRESHOLD))).limit(200),
    db.select({ tribeId: schema.tribeMembers.tribeId }).from(schema.tribeMembers).where(eq(schema.tribeMembers.userId, userId)),
  ]);
  let pulled: Array<[string, number]> = [];
  if (popular.length > 0) {
    const rows = await db.select({ id: schema.posts.id, createdAt: schema.posts.createdAt }).from(schema.posts)
      .where(and(inArray(schema.posts.authorId, popular.map((p) => p.id)), eq(schema.posts.status, 'published'), isNull(schema.posts.deletedAt), readablePostCondition(userId), gt(schema.posts.createdAt, since)))
      .orderBy(desc(schema.posts.createdAt)).limit(cfg.caps.celebrity);
    pulled = rows.map((r) => [r.id, new Date(r.createdAt).getTime()]);
  }
  const following = mergeFollowingCandidates(pairsFromWithScores(pushed), pulled, cfg.caps.following + cfg.caps.celebrity);
  const base = { id: schema.posts.id, originalPostId: schema.posts.originalPostId, tags: schema.posts.tags };
  const [tribeRows, topicRows, trendingRows] = await Promise.all([
    memberships.length > 0 ? db.select(base).from(schema.posts).where(and(inArray(schema.posts.tribeId, memberships.map((m) => m.tribeId)), eq(schema.posts.status, 'published'), readablePostCondition(userId), gt(schema.posts.createdAt, since))).orderBy(desc(schema.posts.createdAt)).limit(cfg.caps.tribes) : Promise.resolve([]),
    db.select(base).from(schema.posts).where(and(eq(schema.posts.status, 'published'), readablePostCondition(userId), gt(schema.posts.createdAt, since))).orderBy(desc(schema.posts.createdAt)).limit(200),
    db.select(base).from(schema.posts).where(and(eq(schema.posts.status, 'published'), readablePostCondition(userId), gt(schema.posts.createdAt, trendingSince))).orderBy(desc(schema.posts.score)).limit(cfg.caps.trending),
  ]);
  const tokens = new Set([...normTokens(values.join(' ')), ...normTokens(languages.join(' '))]);
  const topic = topicRows.filter((p) => (p.tags ?? []).some((t) => tokens.has(t.toLowerCase())))
    .slice(0, cfg.caps.topics).map((p) => ref(p.id, p.originalPostId));
  return { following: following.map((id) => ref(id, null)), tribes: tribeRows.map((p) => ref(p.id, p.originalPostId)),
    topics: topic, trending: trendingRows.map((p) => ref(p.id, p.originalPostId)) };
}
