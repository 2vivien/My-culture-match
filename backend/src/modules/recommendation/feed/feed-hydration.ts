import { and, eq, inArray } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { redis } from '../../../infrastructure/redis';
import { viewableFieldsFor } from '../../consent/consent.service';
import type { HydratedPost } from '../../posts/posts.service';
import { unreadableTribeIds } from '../../tribes/tribes.access';

const COUNTERS = ['likes', 'comments', 'views', 'saves', 'shares'] as const;

/** Indexe le MGET par postId : l'index du tableau plat suit `ids`, PAS la liste filtrée. */
export function countersByPostId(ids: readonly string[], values: readonly (string | null)[]): Map<string, number[]> {
  return new Map(ids.map((id, i) => [id, COUNTERS.map((_, j) => Number(values[i * COUNTERS.length + j] ?? 0))]));
}

/** Originaux des reposts à résoudre (anti-récursion : jamais l'original d'un original). */
export function repostOriginalIds(posts: readonly { type: string; originalPostId: string | null }[]): string[] {
  return [...new Set(posts.filter((p) => p.type === 'Repost' && p.originalPostId).map((p) => p.originalPostId!))];
}

/** Hydratation en lot : IN groupés + consentement + MGET, jamais une requête par post (ADR-008). */
export async function getPostsByIdsBatch(postIds: string[], viewerId: string): Promise<HydratedPost[]> {
  if (postIds.length === 0) return [];
  const posts = await db.select().from(schema.posts).where(inArray(schema.posts.id, postIds));
  const originalIds = repostOriginalIds(posts);
  // Comme le legacy, un repost expose son original publié et lisible : un seul IN pour tous les originaux.
  const originals = originalIds.length
    ? await db.select().from(schema.posts).where(and(inArray(schema.posts.id, originalIds), eq(schema.posts.status, 'published')))
    : [];
  const all = [...posts, ...originals];
  const authorIds = [...new Set(all.map((p) => p.authorId))];
  const tribeIds = [...new Set(all.map((p) => p.tribeId).filter((id): id is string => Boolean(id)))];
  const flairIds = [...new Set(all.map((p) => p.flairId).filter((id): id is string => Boolean(id)))];
  const ids = [...new Set([...postIds, ...originalIds])];
  const [hidden, authors, tribes, flairs, likes, saves, votes, access] = await Promise.all([
    unreadableTribeIds(tribeIds, viewerId),
    db.select().from(schema.users).where(inArray(schema.users.id, authorIds)),
    tribeIds.length ? db.select().from(schema.tribes).where(inArray(schema.tribes.id, tribeIds)) : Promise.resolve([]),
    flairIds.length ? db.select().from(schema.tribeFlairs).where(inArray(schema.tribeFlairs.id, flairIds)) : Promise.resolve([]),
    db.select().from(schema.postLikes).where(and(inArray(schema.postLikes.postId, ids), eq(schema.postLikes.userId, viewerId))),
    db.select().from(schema.saves).where(and(inArray(schema.saves.postId, ids), eq(schema.saves.userId, viewerId))),
    db.select().from(schema.postVotes).where(and(inArray(schema.postVotes.postId, ids), eq(schema.postVotes.userId, viewerId))),
    viewableFieldsFor(viewerId, authorIds),
  ]);
  const values = await redis.mget(...ids.flatMap((id) => COUNTERS.map((c) => `post:${id}:d:${c}`)));
  const counters = countersByPostId(ids, values);
  const author = new Map(authors.map((a) => [a.id, a]));
  const tribe = new Map(tribes.map((t) => [t.id, t]));
  const flair = new Map(flairs.map((f) => [f.id, f]));
  const liked = new Set(likes.map((l) => l.postId)); const saved = new Set(saves.map((s) => s.postId));
  const voted = new Map(votes.map((v) => [v.postId, v.value]));
  const rank = new Map(postIds.map((id, i) => [id, i]));
  const hydrate = (p: typeof posts[number]): HydratedPost => {
    const a = author.get(p.authorId); const perm = access.get(p.authorId);
    const d = counters.get(p.id) ?? [0, 0, 0, 0, 0];
    const t = p.tribeId ? tribe.get(p.tribeId) : undefined;
    const f = p.flairId ? flair.get(p.flairId) : undefined;
    return {
      id: p.id,
      author: a && perm?.profile ? { id: a.id, name: a.name, username: a.username, avatar: perm.photos ? a.avatar : null, level: a.level, glow: a.glow } : { id: p.authorId, name: 'Utilisateur', username: 'user', avatar: null, level: 1, glow: 'none' },
      tribe: t ? { id: t.id, name: t.name, tag: t.tag ?? '', avatar: t.avatar ?? null } : null,
      flair: f ? { id: f.id, name: f.name, color: f.color } : null,
      type: p.type, title: p.title, body: p.body, mediaUrls: p.mediaUrls ?? [], linkUrl: p.linkUrl, tags: p.tags ?? [],
      status: p.status, pinned: p.pinned, score: p.score,
      likes: p.likes + d[0]!, comments: p.comments + d[1]!, views: p.views + d[2]!, saves: p.saves + d[3]!, shares: p.shares + d[4]!,
      originalPost: null, likedByMe: liked.has(p.id), savedByMe: saved.has(p.id), myVote: voted.get(p.id) ?? 0,
      createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
    } satisfies HydratedPost;
  };
  const originalById = new Map(originals.filter((p) => !(p.tribeId && hidden.has(p.tribeId))).map((p) => [p.id, hydrate(p)]));
  const visible = posts.filter((p) => p.status !== 'deleted' && (p.status !== 'flagged' || p.authorId === viewerId) && !(p.tribeId && hidden.has(p.tribeId)));
  return visible.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)).map((p) => {
    const post = hydrate(p);
    post.originalPost = p.type === 'Repost' && p.originalPostId ? originalById.get(p.originalPostId) ?? null : null;
    return post;
  });
}
