import { and, desc, eq, gt, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { env } from '../../config/env';
import { blockedCounterparts } from '../../shared/utils/blocks';
import { CELEBRITY_FOLLOWER_THRESHOLD, followingKey } from './fanout';
import { mergeFollowingCandidates, pairsFromWithScores } from './following.merge';
import { getPostsByIds, type HydratedPost } from '../posts/posts.service';
import { readablePostCondition } from '../tribes/tribes.access';
import { sortHot, hotRank, HOME_WINDOW_MS } from './feed.home';
import { compareIdDesc, decodeFeedCursor, encodeFeedCursor, isAfterCursor } from './feed.cursor';
import { scoreFeed, type FeedContext, type PostFeatures, type UserFeatures } from '../culture-engine/scoring';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../recommendation/config/community.config';
import { applyCommunitySignal, applyFormatQuota } from '../recommendation/community/feed-community-signal';
import { buildCommunitySignals } from '../recommendation/orchestration/feed.community.enricher';
import type { ViewerFeatures } from '../recommendation/community/community.types';
import { fetchSharedFriends } from '../recommendation/data/community.repository';
import { DEFAULT_FEED_CONFIG } from '../recommendation/config/feed.config';
import { mergeCandidates } from '../recommendation/feed/feed-candidates';
import { fetchFeedSourceIds } from '../recommendation/feed/feed-sources.repository';
import { getPostsByIdsBatch } from '../recommendation/feed/feed-hydration';
import { filterFeedCandidates, paginateFeed, resolveFeedPageLimit } from './feed.contract';
import { resolveViewerFeatures } from './feed.viewer-signals';
import { fetchViewerSignalRows } from './feed.viewer-signals.repository';
import { recordProductEvent } from '../analytics/product-events.service';

const FEED_CANDIDATES = 100;
const FOR_YOU_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

async function blockedIds(userId: string): Promise<Set<string>> { return blockedCounterparts(userId); }

function toFeatures(post: HydratedPost): PostFeatures {
  return {
    id: post.id,
    authorId: post.author.id,
    type: post.type,
    title: post.title,
    body: post.body,
    tags: post.tags,
    status: post.status,
    likes: post.likes,
    comments: post.comments,
    views: post.views,
    createdAt: post.createdAt,
    tribeId: post.tribe?.id ?? null,
  };
}

export type FeedFilter = 'following' | 'for-you' | 'popular' | 'new' | 'tribes';

/** Fil d'accueil : posts publiés des tribus rejointes, classés « Hot ». Posts bloqués exclus. */
async function getTribesHome(userId: string, limit: number, cursorRaw?: string): Promise<{ posts: HydratedPost[]; total: number; nextCursor: string | null } | null> {
  const memberships = await db.select({ tribeId: schema.tribeMembers.tribeId }).from(schema.tribeMembers).where(eq(schema.tribeMembers.userId, userId));
  if (memberships.length === 0) return null;

  // Curseur keyset (#351) : l'ordre SQL (hot, created_at, id) est le même tuple
  // que sortHot en mémoire — aucune répétition/omission entre pages.
  const cursor = decodeFeedCursor(cursorRaw);
  const hot = sql<number>`(SIGN(${schema.posts.score})::float * LOG(GREATEST(ABS(${schema.posts.score}), 1)) + EXTRACT(EPOCH FROM ${schema.posts.createdAt}) / 45000)`;
  const conditions = [
    inArray(schema.posts.tribeId, memberships.map((m) => m.tribeId)),
    eq(schema.posts.status, 'published'),
    gt(schema.posts.createdAt, new Date(Date.now() - HOME_WINDOW_MS)),
  ];
  if (cursor && cursor.t !== undefined) {
    conditions.push(sql`(${hot}, ${schema.posts.createdAt}, ${schema.posts.id}) < (${cursor.k}, ${new Date(cursor.t)}, ${cursor.id})`);
  }
  const rows = await db
    .select({ id: schema.posts.id, score: schema.posts.score, createdAt: schema.posts.createdAt })
    .from(schema.posts)
    .where(and(...conditions))
    .orderBy(desc(hot), desc(schema.posts.createdAt), desc(schema.posts.id))
    .limit(FEED_CANDIDATES);
  if (rows.length === 0) return { posts: [], total: 0, nextCursor: null };

  const blocked = await blockedIds(userId);
  const hydrated = (await getPostsByIds(rows.map((r) => r.id), userId)).filter((p) => !blocked.has(p.author.id));
  const ordered = sortHot(hydrated);
  const page = ordered.slice(0, limit);
  const lastPage = page[page.length - 1];
  const lastRow = rows[rows.length - 1] as (typeof rows)[number];
  const boundary = lastPage ?? ordered[ordered.length - 1];
  const hasMore = ordered.length > limit || rows.length === FEED_CANDIDATES;
  const nextCursor = hasMore
    ? encodeFeedCursor(boundary
      ? { k: hotRank(boundary.score, boundary.createdAt), t: new Date(boundary.createdAt).getTime(), id: boundary.id }
      : { k: hotRank(lastRow.score, lastRow.createdAt), t: new Date(lastRow.createdAt).getTime(), id: lastRow.id })
    : null;
  return { posts: page, total: ordered.length, nextCursor };
}

/**
 * Feed public pour les visiteurs : publications publiées récemment, sans
 * personnalisation ni états personnels. Les tribus privées restent exclues.
 */
export async function getGuestFeed(
  filter: 'for-you' | 'popular' | 'new' = 'for-you',
  limit = 30,
  cursor?: string,
): Promise<{ posts: HydratedPost[]; total: number; nextCursor: string | null }> {
  // Curseur keyset (#351) appliqué dans la requête : la fenêtre de candidats
  // suit le curseur, les anciens posts restent atteignables.
  const decoded = decodeFeedCursor(cursor);
  const byNew = filter === 'new';
  const keyset = decoded
    ? byNew
      ? or(lt(schema.posts.createdAt, new Date(decoded.k)), and(eq(schema.posts.createdAt, new Date(decoded.k)), lt(schema.posts.id, decoded.id)))
      : or(lt(schema.posts.score, decoded.k), and(eq(schema.posts.score, decoded.k), lt(schema.posts.id, decoded.id)))
    : undefined;
  const rows = await db
    .select({ id: schema.posts.id, score: schema.posts.score, createdAt: schema.posts.createdAt })
    .from(schema.posts)
    .where(and(
      eq(schema.posts.status, 'published'),
      isNull(schema.posts.deletedAt),
      readablePostCondition(''),
      gt(schema.posts.createdAt, new Date(Date.now() - FOR_YOU_WINDOW_MS)),
      keyset,
    ))
    .orderBy(byNew ? desc(schema.posts.createdAt) : desc(schema.posts.score), desc(schema.posts.id))
    .limit(FEED_CANDIDATES);
  const postIds = rows.map((r) => r.id);
  if (postIds.length === 0) return { posts: [], total: 0, nextCursor: null };

  // viewerId vide : aucun like/save/vote personnel ne peut correspondre.
  const hydrated = await getPostsByIds(postIds, '');
  const visible = hydrated.filter((p) => p.status === 'published');
  const page = visible.slice(0, limit);
  const hasMore = visible.length > limit || rows.length === FEED_CANDIDATES;
  const lastVisible = page[page.length - 1] ?? visible[visible.length - 1];
  const lastRow = rows[rows.length - 1] as (typeof rows)[number];
  const boundary = lastVisible
    ? { k: byNew ? new Date(lastVisible.createdAt).getTime() : lastVisible.score, id: lastVisible.id }
    : { k: byNew ? new Date(lastRow.createdAt).getTime() : lastRow.score, id: lastRow.id };
  const nextCursor = hasMore ? encodeFeedCursor(boundary) : null;
  return { posts: page, total: visible.length, nextCursor };
}

/**
 * GET /api/feed?filter=tribes|following|for-you|popular|new.
 * `tribes` = accueil des tribus rejointes (Hot) ; sans tribu rejointe, repli sur « for-you » pour ne pas
 * afficher un fil vide à un nouveau compte. Les autres filtres sont rankés par le Culture Engine.
 */
/**
 * Candidats du fil « Abonnements » (#173) : posts poussés dans le ZSET Redis + posts récents des comptes
 * populaires suivis, dont la publication n'est pas poussée (au-delà de CELEBRITY_FOLLOWER_THRESHOLD abonnés).
 * Sans cette lecture à la demande, les abonnés d'un compte populaire ne voyaient jamais ses posts.
 */
async function followingCandidates(userId: string): Promise<string[]> {
  const [pushedFlat, popular] = await Promise.all([
    redis.zrevrange(followingKey(userId), 0, FEED_CANDIDATES - 1, 'WITHSCORES'),
    db
      .select({ id: schema.users.id })
      .from(schema.follows)
      .innerJoin(schema.users, eq(schema.users.id, schema.follows.followingId))
      .where(and(
        eq(schema.follows.followerId, userId),
        eq(schema.follows.status, 'ACCEPTED'),
        gte(schema.users.followersCount, CELEBRITY_FOLLOWER_THRESHOLD),
      ))
      .limit(200),
  ]);
  let pulled: Array<[string, number]> = [];
  if (popular.length > 0) {
    const rows = await db
      .select({ id: schema.posts.id, createdAt: schema.posts.createdAt })
      .from(schema.posts)
      .where(and(
        inArray(schema.posts.authorId, popular.map((p) => p.id)),
        eq(schema.posts.status, 'published'),
        isNull(schema.posts.deletedAt),
        readablePostCondition(userId),
        gt(schema.posts.createdAt, new Date(Date.now() - FOR_YOU_WINDOW_MS)),
      ))
      .orderBy(desc(schema.posts.createdAt))
      .limit(FEED_CANDIDATES);
    pulled = rows.map((r) => [r.id, new Date(r.createdAt).getTime()]);
  }
  return mergeFollowingCandidates(pairsFromWithScores(pushedFlat), pulled, FEED_CANDIDATES);
}

/** Un événement par requête, agrégé : `count` = posts effectivement renvoyés. Écriture best-effort. */
async function withImpression<T extends { posts: HydratedPost[] }>(result: T, userId: string): Promise<T> {
  if (result.posts.length > 0) await recordProductEvent(userId, 'impression', { count: result.posts.length });
  return result;
}

export async function getFeed(
  userId: string,
  requested: FeedFilter = 'following',
  limit = 30,
  cursor?: string,
): Promise<{ posts: HydratedPost[]; total: number; nextCursor: string | null }> {
  const decoded = decodeFeedCursor(cursor);
  let filter: Exclude<FeedFilter, 'tribes'>;
  if (requested === 'tribes') {
    const home = await getTribesHome(userId, limit, cursor);
    if (home) return withImpression(home, userId);
    filter = 'for-you';
  } else {
    filter = requested;
  }
  const [me] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!me) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');

  const v2 = env.FEATURE_FEED_V2;
  const blocked = await blockedIds(userId);
  const seenKey = `feed:seen:${userId}`;
  // Le suivi « déjà vus » est propre à V2 : sur main (flags OFF) aucune lecture/écriture Redis ici.
  const seenIds = v2 ? new Set(await redis.smembers(seenKey)) : null;

  let postIds: string[];
  if (v2 && filter === 'for-you') {
    const sources = await fetchFeedSourceIds(userId, me.values ?? [], me.languages ?? [], DEFAULT_FEED_CONFIG);
    postIds = mergeCandidates(sources, DEFAULT_FEED_CONFIG);
  } else if (filter === 'following') {
    postIds = await followingCandidates(userId);
  } else {
    const rows = await db
      .select({ id: schema.posts.id, authorId: schema.posts.authorId })
      .from(schema.posts)
      .where(and(eq(schema.posts.status, 'published'), readablePostCondition(userId), gt(schema.posts.createdAt, new Date(Date.now() - FOR_YOU_WINDOW_MS))))
      .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
      .limit(FEED_CANDIDATES);
    postIds = rows.map((r) => r.id);
  }

  if (postIds.length === 0) return { posts: [], total: 0, nextCursor: null };

  const hydrated = v2
    ? await getPostsByIdsBatch(postIds, userId)
    : await getPostsByIds(postIds, userId);
  const candidates = filterFeedCandidates<HydratedPost>(hydrated, blocked, userId, seenIds);

  if (candidates.length === 0) return { posts: [], total: 0, nextCursor: null };

  // Vecteurs pour la résonance culturelle
  const [uvecRow] = await db.select({ vector: schema.userProfileVectors.vector }).from(schema.userProfileVectors).where(eq(schema.userProfileVectors.userId, userId)).limit(1);
  const pvecRows = await db.select({ postId: schema.postProfileVectors.postId, vector: schema.postProfileVectors.vector }).from(schema.postProfileVectors).where(inArray(schema.postProfileVectors.postId, candidates.map((p) => p.id)));

  const userVector = uvecRow?.vector ?? {};
  const postVectors: Record<string, Record<string, number>> = {};
  for (const row of pvecRows) postVectors[row.postId] = row.vector;

  const userCulture = [...(me.values ?? []), me.country, me.region, ...(me.languages ?? [])].filter((v): v is string => Boolean(v));
  const user: UserFeatures = {
    id: me.id,
    values: me.values,
    languages: me.languages,
    ethnicity: me.ethnicity,
    country: me.country,
    region: me.region,
    interests: me.values ?? [],
  };

  const tribeIds = [...new Set(candidates.map((p) => p.tribe?.id).filter((id): id is string => Boolean(id)))];
  // Sur main, le score legacy n'a aucun signal social : ni lecture Redis, ni sharedTribes dans le contexte.
  const sharedTribesByTribe = v2 ? await fetchSharedFriends(userId, tribeIds) : new Map<string, number>();
  // Contrat legacy (flags OFF) conservé à l'identique : topics vides, follows = filtre d'UI, pas de position.
  const baseViewer: ViewerFeatures = { id: me.id, values: me.values ?? [], languages: me.languages ?? [], country: me.country,
    region: me.region, diaspora: me.diaspora, joinedTopics: [], hasFollows: filter === 'following', locationConsent: false };
  const enabled = env.FEATURE_COMMUNITY_SIGNAL;
  // Aucune requête de signal quand le flag est off : zéro coût sur le chemin legacy.
  const viewer = resolveViewerFeatures(
    enabled,
    baseViewer,
    enabled ? await fetchViewerSignalRows(userId) : null,
    me.locationSharingEnabled,
  );
  const community = await buildCommunitySignals(userId, tribeIds, viewer, C, v2 ? sharedTribesByTribe : undefined, enabled);
  const scored = candidates.map((post) => {
    const ctx: FeedContext = {
      seenPostIds: v2 ? [...(seenIds ?? [])] : [],
      userCulture,
      userVector,
      postVectors,
      sharedTribes: v2 && post.tribe?.id ? sharedTribesByTribe.get(post.tribe.id) ?? 0 : 0,
      followingAuthor: filter === 'following',
    };
    const cPost = post.tribe?.id ? community.get(post.tribe.id) ?? 0.5 : 0.5;
    return { post, score: applyCommunitySignal(scoreFeed(toFeatures(post), user, ctx), cPost, C, enabled) };
  });

  // Ordre total déterministe (#351) : clé de classement desc, puis id desc
  // (points de code). Le curseur keyset remplace l'offset : les items après
  // le curseur sont sélectionnés sur la liste déjà triée/filtrée (bloqués,
  // vus V2), donc insertion concurrente ne répète ni n'omet rien.
  const keyOf = (s: typeof scored[number]) => (filter === 'new' ? new Date(s.post.createdAt).getTime() : s.score);
  scored.sort((a, b) => keyOf(b) - keyOf(a) || compareIdDesc(a.post.id, b.post.id));
  const filtered = decoded ? scored.filter((s) => isAfterCursor(keyOf(s), s.post.id, decoded)) : scored;

  const k = resolveFeedPageLimit(limit, v2);
  let consumed: number;
  let page: HydratedPost[];
  if (enabled) {
    const quota = applyFormatQuota(filtered.map((s) => s.post), k, C);
    page = quota.items; consumed = quota.consumed;
  } else {
    const paged = paginateFeed<HydratedPost>(filtered.map((s) => s.post), 0, limit, v2);
    page = paged.items; consumed = paged.consumed;
  }
  const boundary = consumed > 0 ? filtered[consumed - 1] : undefined;
  const nextCursor = boundary && consumed < filtered.length
    ? encodeFeedCursor({ k: keyOf(boundary), id: boundary.post.id })
    : null;
  if (v2 && page.length > 0) { await redis.sadd(seenKey, ...page.map((p) => p.id)); await redis.expire(seenKey, C.ttl.seen * 60); }
  return withImpression({ posts: page, total: scored.length, nextCursor }, userId);
}
