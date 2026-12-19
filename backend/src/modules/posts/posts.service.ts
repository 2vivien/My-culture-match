import { eq, and, lt, desc, inArray, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { extractHashtags, isValidPublicUrl } from '../../shared/utils/content';
import { moderatePost, moderateText } from './moderation';
import { incrementCounter, decrementCounter, getCounterDeltas, getCounterDeltasBatch, type CounterName } from '../feed/counters';
import { createNotification } from '../notifications/notifications.service';
import { enqueueFeedFanout, enqueueSearchIndex, enqueuePostEmbedding } from './posts.jobs';
import { enqueueModerationScan } from '../moderation/moderation.queue';
import { assertCanWriteInTribe } from '../tribes/tribes.sanctions.service';
import { postsCreatedTotal } from '../../infrastructure/monitoring/metrics';
import { assertCanReadTribePost, unreadableTribeIds } from '../tribes/tribes.access';
import { createPollForPost, updatePollForPost } from './polls.service';
import type { CreatePostInput, CreateCommentInput, UpdatePostInput } from './posts.schemas';
import { sortCommentTree, type CommentSort } from './comments.ranking';
import { canViewField, canViewProfile, viewableFieldsFor, discoverableFieldsFor } from '../consent/consent.service';

/** Nombre maximal de commentaires chargés pour un tri classé (arbre calculé en mémoire). */
const MAX_RANKED_COMMENTS = 500;

const POST_CACHE_TTL = 30 * 60; // 30 min
const postCacheKey = (id: string) => `post:${id}`;
/** Détail complet pour les visiteurs (sans relations personnelles), courte TTL. */
const guestPostCacheKey = (id: string) => `post:guest:${id}`;
const GUEST_POST_TTL = 60;

export interface HydratedPost {
  id: string;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
    level: number;
    glow: string;
  };
  tribe: { id: string; name: string; tag: string; avatar: string | null } | null;
  flair: { id: string; name: string; color: string } | null;
  type: string;
  title: string | null;
  body: string | null;
  mediaUrls: string[];
  linkUrl: string | null;
  tags: string[];
  status: string;
  pinned: boolean;
  score: number;
  likes: number;
  comments: number;
  views: number;
  saves: number;
  shares: number;
  /** Post original si type=Repost (hydraté : auteur + contenu complet). */
  originalPost: Omit<HydratedPost, 'originalPost'> | null;
  likedByMe: boolean;
  savedByMe: boolean;
  myVote: number;
  createdAt: string;
  updatedAt: string;
}

/** Crée une post ou un repost. Fanout + indexation + embedding en arrière-plan. */
export async function createPost(userId: string, input: CreatePostInput): Promise<HydratedPost> {
  if (input.type === 'Images' && (!input.mediaUrls || input.mediaUrls.length === 0)) {
    throw AppError.badRequest('Un post Images nécessite au moins un média', 'MEDIA_REQUIRED');
  }
  if (input.type === 'Link') {
    if (!input.linkUrl) throw AppError.badRequest('Un post Link nécessite une URL', 'LINK_REQUIRED');
    if (!isValidPublicUrl(input.linkUrl)) {
      throw AppError.badRequest('URL invalide : seules les URLs publiques (http/https) sont acceptées', 'INVALID_URL');
    }
  }
  if (input.type === 'Text' && !input.body?.trim()) {
    throw AppError.badRequest('Un post Text nécessite un contenu', 'BODY_REQUIRED');
  }
  if (['discussion', 'story', 'recommendation'].includes(input.type) && !input.body?.trim()) {
    throw AppError.badRequest('Ce type de publication nécessite un contenu', 'BODY_REQUIRED');
  }
  if (input.type === 'question' && !input.body?.trim()) {
    throw AppError.badRequest('Un post question nécessite un contenu', 'BODY_REQUIRED');
  }
  if (input.type === 'announcement' && !input.title?.trim()) {
    throw AppError.badRequest('Un post annonce nécessite un titre', 'TITLE_REQUIRED');
  }
  if (input.type === 'resource' && !input.linkUrl && !input.body?.trim()) {
    throw AppError.badRequest('Un post ressource nécessite une URL ou un contenu', 'RESOURCE_REQUIRED');
  }
  if (input.type === 'poll') {
    if (!input.pollQuestion?.trim()) throw AppError.badRequest('Un sondage nécessite une question', 'POLL_QUESTION_REQUIRED');
    if (!input.pollOptions || input.pollOptions.length < 2 || input.pollOptions.length > 6) {
      throw AppError.badRequest('Un sondage nécessite entre 2 et 6 options', 'POLL_OPTIONS_REQUIRED');
    }
  }
  if (input.type === 'Repost') {
    if (!input.tribeId) throw AppError.badRequest('Choisissez une communauté pour reposter', 'TRIBE_REQUIRED');
    if (!input.originalPostId) throw AppError.badRequest('Post original manquant', 'ORIGINAL_POST_REQUIRED');
    const [original] = await db
      .select({ id: schema.posts.id, status: schema.posts.status, authorId: schema.posts.authorId, tribeId: schema.posts.tribeId })
      .from(schema.posts)
      .where(eq(schema.posts.id, input.originalPostId))
      .limit(1);
    if (!original || original.status !== 'published') {
      throw AppError.notFound('Post original introuvable', 'POST_NOT_FOUND');
    }
    await assertCanReadTribePost(original.tribeId, userId);
    if (original.tribeId) {
      const [originTribe] = await db.select({ visibility: schema.tribes.visibility }).from(schema.tribes).where(eq(schema.tribes.id, original.tribeId)).limit(1);
      if (originTribe?.visibility === 'private') {
        throw AppError.forbidden('Un post d’une communauté privée ne peut pas être reposté', 'PRIVATE_REPOST_FORBIDDEN');
      }
    }
    if (original.authorId === userId) {
      throw AppError.badRequest('Vous ne pouvez pas reposter votre propre publication', 'SELF_REPOST_NOT_ALLOWED');
    }
  }

  if (input.tribeId) {
    const member = await db
      .select({ userId: schema.tribeMembers.userId })
      .from(schema.tribeMembers)
      .where(and(eq(schema.tribeMembers.tribeId, input.tribeId), eq(schema.tribeMembers.userId, userId)))
      .limit(1);
    if (!member[0]) throw AppError.forbidden('Vous devez être membre de cette communauté pour y poster', 'TRIBE_MEMBERSHIP_REQUIRED');
    await assertCanWriteInTribe(input.tribeId, userId);
  }
  if (input.flairId) {
    if (!input.tribeId) throw AppError.badRequest('Un flair nécessite une communauté', 'FLAIR_REQUIRES_TRIBE');
    const [flair] = await db.select({ id: schema.tribeFlairs.id }).from(schema.tribeFlairs).where(and(eq(schema.tribeFlairs.id, input.flairId), eq(schema.tribeFlairs.tribeId, input.tribeId))).limit(1);
    if (!flair) throw AppError.badRequest('Flair inconnu pour cette communauté', 'FLAIR_NOT_FOUND');
  }

  const moderation = moderatePost(input.title ?? '', input.body);
  const status = moderation.flag ? 'flagged' : 'published';
  const tags = input.tags ?? [];
  for (const t of extractHashtags(`${input.title} ${input.body ?? ''}`)) {
    if (!tags.includes(t)) tags.push(t);
    if (tags.length >= 5) break;
  }

  const post = await db.transaction(async (tx) => {
    const [createdPost] = await tx
      .insert(schema.posts)
      .values({
      authorId: userId,
      tribeId: input.tribeId ?? null,
      flairId: input.flairId ?? null,
      type: input.type,
      title: input.title ?? null,
      body: input.body ?? null,
      mediaUrls: input.mediaUrls ?? [],
      linkUrl: input.linkUrl ?? null,
      tags,
      status,
      // Repost : référence du post original partagé.
      originalPostId: input.type === 'Repost' ? input.originalPostId ?? null : null,
      originalAuthorId:
        input.type === 'Repost' && input.originalPostId
          ? (await db
              .select({ authorId: schema.posts.authorId })
              .from(schema.posts)
              .where(eq(schema.posts.id, input.originalPostId))
              .limit(1))[0]?.authorId ?? null
          : null,
      })
      .returning();

    if (!createdPost) throw AppError.badRequest('Échec de création du post', 'POST_CREATE_FAILED');
    // Le post et son sondage sont validés ensemble : aucun post poll orphelin en cas d'échec.
    if (input.type === 'poll') {
      await createPollForPost(
        createdPost.id,
        input.pollQuestion!,
        input.pollOptions!,
        input.pollClosesAt ?? null,
        tx as unknown as typeof db,
      );
    }
    return createdPost;
  });

  // Jobs async : fanout followers, indexation search, embedding post, scan modération
  await enqueueFeedFanout(post.id, userId);
  // Les posts d'une tribu privée ne sont jamais indexés pour la recherche.
  const [tribeRow] = input.tribeId ? await db.select({ visibility: schema.tribes.visibility }).from(schema.tribes).where(eq(schema.tribes.id, input.tribeId)).limit(1) : [];
  if (status === 'published' && tribeRow?.visibility !== 'private') {
    await enqueueSearchIndex(post.id);
  }
  await enqueuePostEmbedding(post.id);
  await enqueueModerationScan('post', post.id);
  postsCreatedTotal.inc();

  return hydratePost(post, userId, await postRelations(post.id, userId));
}

async function postRelations(postId: string, userId: string): Promise<{ liked: boolean; saved: boolean; vote: number }> {
  // Visiteur : aucune relation personnelle à interroger.
  if (!userId) return { liked: false, saved: false, vote: 0 };
  const [like, save, vote] = await Promise.all([
    db.select().from(schema.postLikes).where(and(eq(schema.postLikes.postId, postId), eq(schema.postLikes.userId, userId))).limit(1),
    db.select().from(schema.saves).where(and(eq(schema.saves.postId, postId), eq(schema.saves.userId, userId))).limit(1),
    db.select().from(schema.postVotes).where(and(eq(schema.postVotes.postId, postId), eq(schema.postVotes.userId, userId))).limit(1),
  ]);
  return { liked: Boolean(like[0]), saved: Boolean(save[0]), vote: vote[0]?.value ?? 0 };
}

/** Données d'hydratation déjà chargées en lot (feed) : aucun aller-retour par post. */
interface PreloadedPost {
  author: typeof schema.users.$inferSelect | undefined;
  tribe: typeof schema.tribes.$inferSelect | null;
  flair: { id: string; name: string; color: string } | null;
  deltas: Record<CounterName, number>;
  canSeeProfile: boolean;
  canSeePhotos: boolean;
}

async function hydratePost(
  post: schema.Post,
  viewerId: string,
  rel: { liked: boolean; saved: boolean; vote: number },
  /** Anti-récursion : on n'hydrate pas l'original d'un original. */
  isOriginal = false,
  /** Lot préchargé par getPostsByIds ; absent = chargement unitaire (détail, création). */
  pre?: PreloadedPost,
): Promise<HydratedPost> {
  let author: typeof schema.users.$inferSelect | undefined;
  let tribe: typeof schema.tribes.$inferSelect | null;
  let flair: { id: string; name: string; color: string } | null;
  let deltas: Record<CounterName, number>;
  let canSeeProfile: boolean;
  let canSeePhotos: boolean;
  if (pre) {
    ({ author, tribe, flair, deltas, canSeeProfile, canSeePhotos } = pre);
  } else {
    // Toutes ces lectures sont indépendantes : envoyées en parallèle pour
    // réduire le temps d'ouverture du détail (surtout sur une connexion froide).
    const [authorRows, tribeRows, flairRows, fetchedDeltas] = await Promise.all([
      db.select().from(schema.users).where(eq(schema.users.id, post.authorId)).limit(1),
      post.tribeId ? db.select().from(schema.tribes).where(eq(schema.tribes.id, post.tribeId)).limit(1) : Promise.resolve([]),
      post.flairId ? db.select({ id: schema.tribeFlairs.id, name: schema.tribeFlairs.name, color: schema.tribeFlairs.color }).from(schema.tribeFlairs).where(eq(schema.tribeFlairs.id, post.flairId)).limit(1) : Promise.resolve([]),
      getCounterDeltas(post.id),
    ]);
    author = authorRows[0];
    // L'auteur d'un post est un profil comme un autre : la carte ne doit pas
    // exposer ce que GET /api/users/:id refuserait au même lecteur.
    canSeeProfile = await canViewProfile(viewerId, post.authorId);
    canSeePhotos = canSeeProfile && await canViewField(viewerId, post.authorId, 'photos');
    tribe = tribeRows[0] ?? null;
    flair = flairRows[0] ?? null;
    deltas = fetchedDeltas;
  }

  // Repost : hydrate le post original (auteur + contenu complet) pour l'affichage.
  let originalPost: HydratedPost['originalPost'] = null;
  if (!isOriginal && post.type === 'Repost' && post.originalPostId) {
    const [original] = await db
      .select()
      .from(schema.posts)
      .where(and(eq(schema.posts.id, post.originalPostId), eq(schema.posts.status, 'published')))
      .limit(1);
    // Reposts anciens d'un post devenu privé : l'original n'est exposé qu'à ceux qui peuvent le lire.
    const originalHidden = original?.tribeId ? (await unreadableTribeIds([original.tribeId], viewerId)).has(original.tribeId) : false;
    if (original && !originalHidden) {
      const origRel = await postRelations(original.id, viewerId);
      originalPost = await hydratePost(original, viewerId, origRel, true);
    }
  }

  return {
    id: post.id,
    author: author && canSeeProfile
      ? {
          id: author.id,
          name: author.name,
          username: author.username,
          avatar: canSeePhotos ? author.avatar : null,
          level: author.level,
          glow: author.glow,
        }
      : { id: post.authorId, name: 'Utilisateur', username: 'user', avatar: null, level: 1, glow: 'none' },
    tribe: tribe ? { id: tribe.id, name: tribe.name, tag: tribe.tag ?? '', avatar: tribe.avatar ?? null } : null,
    flair,
    type: post.type,
    title: post.title,
    body: post.body,
    mediaUrls: post.mediaUrls ?? [],
    linkUrl: post.linkUrl,
    tags: post.tags ?? [],
    status: post.status,
    pinned: post.pinned,
    score: post.score,
    likes: post.likes + deltas.likes,
    comments: post.comments + deltas.comments,
    views: post.views + deltas.views,
    saves: post.saves + deltas.saves,
    shares: post.shares + deltas.shares,
    originalPost,
    likedByMe: rel.liked,
    savedByMe: rel.saved,
    myVote: rel.vote,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

/** GET /api/posts/:id — détail (exclut les posts non publiés pour les tiers). */
/** Reconstitue en Date les champs date d'un post relu depuis le cache JSON. */
function reviveDates(post: schema.Post): schema.Post {
  const revive = (v: unknown) => (typeof v === 'string' ? new Date(v) : v);
  return { ...post, createdAt: revive(post.createdAt), updatedAt: revive(post.updatedAt), deletedAt: revive(post.deletedAt) } as schema.Post;
}

export async function getPostById(postId: string, viewerId: string): Promise<HydratedPost> {
  // Visiteur : le détail est identique pour tous, on sert la version hydratée en cache.
  if (!viewerId) {
    const hydratedCache = await redis.get(guestPostCacheKey(postId));
    if (hydratedCache) return JSON.parse(hydratedCache) as HydratedPost;
  }

  const finish = async (post: schema.Post): Promise<HydratedPost> => {
    if (post.status === 'flagged' && post.authorId !== viewerId) {
      throw AppError.forbidden('Ce post est en attente de modération', 'POST_FLAGGED');
    }
    await assertCanReadTribePost(post.tribeId, viewerId);
    const rel = await postRelations(postId, viewerId);
    const hydrated = await hydratePost(post, viewerId, rel);
    if (!viewerId && hydrated.status === 'published') {
      await redis.set(guestPostCacheKey(postId), JSON.stringify(hydrated), 'EX', GUEST_POST_TTL);
    }
    return hydrated;
  };

  const cached = await redis.get(postCacheKey(postId));
  if (cached) {
    // JSON.parse rend les dates en chaînes : hydratePost appelle toISOString(), qui lèverait une exception (500) à chaque
    // lecture répétée d'un post dans la fenêtre du cache. On les reconstitue donc en Date.
    const post = reviveDates(JSON.parse(cached) as schema.Post);
    if (post.status !== 'deleted') return finish(post);
  }

  const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post) throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  if (post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  // Seul un post publié est mis en cache : une version « signalée » servie à tous pendant 30 minutes contournerait la modération.
  if (post.status === 'published') await redis.set(postCacheKey(postId), JSON.stringify(post), 'EX', POST_CACHE_TTL);
  return finish(post);
}

/** Hydratation groupée (feed) : exclut supprimés + flagged hors auteur. */
export async function getPostsByIds(postIds: string[], viewerId: string): Promise<HydratedPost[]> {
  if (postIds.length === 0) return [];

  const rows = await db.select().from(schema.posts).where(inArray(schema.posts.id, postIds));
  const hiddenTribes = await unreadableTribeIds(rows.map((p) => p.tribeId).filter((id): id is string => Boolean(id)), viewerId);
  const visible = rows.filter((p) => p.status !== 'deleted' && (p.status !== 'flagged' || p.authorId === viewerId) && !(p.tribeId && hiddenTribes.has(p.tribeId)));
  // L'ordre des ids reçus fait foi (tri hot/top/épinglage, feed classé) ; la lecture SQL `inArray` n'a pas d'ordre garanti.
  const rank = new Map(postIds.map((id, i) => [id, i]));
  const posts = [...visible].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));

  // Préchargement groupé (#354) : auteurs, tribus, flairs distincts en IN,
  // deltas compteurs en un seul mget, accès profil/photo via le lot de
  // consentement (équivalent batché de canViewProfile/canViewField).
  const authorIds = [...new Set(posts.map((p) => p.authorId))];
  const tribeIdList = [...new Set(posts.map((p) => p.tribeId).filter((id): id is string => Boolean(id)))];
  const flairIdList = [...new Set(posts.map((p) => p.flairId).filter((id): id is string => Boolean(id)))];
  const noDeltas = (): Record<CounterName, number> => ({ likes: 0, comments: 0, views: 0, saves: 0, shares: 0 });

  const [likes, saves, votes, authorRows, tribeRows, flairRows, deltasMap, accessMap] = await Promise.all([
    db.select().from(schema.postLikes).where(and(inArray(schema.postLikes.postId, postIds), eq(schema.postLikes.userId, viewerId))),
    db.select().from(schema.saves).where(and(inArray(schema.saves.postId, postIds), eq(schema.saves.userId, viewerId))),
    db.select().from(schema.postVotes).where(and(inArray(schema.postVotes.postId, postIds), eq(schema.postVotes.userId, viewerId))),
    db.select().from(schema.users).where(inArray(schema.users.id, authorIds)),
    tribeIdList.length > 0 ? db.select().from(schema.tribes).where(inArray(schema.tribes.id, tribeIdList)) : Promise.resolve([]),
    flairIdList.length > 0 ? db.select({ id: schema.tribeFlairs.id, name: schema.tribeFlairs.name, color: schema.tribeFlairs.color }).from(schema.tribeFlairs).where(inArray(schema.tribeFlairs.id, flairIdList)) : Promise.resolve([]),
    getCounterDeltasBatch(posts.map((p) => p.id)),
    discoverableFieldsFor(viewerId, authorIds),
  ]);
  const likedSet = new Set(likes.map((l) => l.postId));
  const savedSet = new Set(saves.map((s) => s.postId));
  const voteMap = new Map(votes.map((v) => [v.postId, v.value]));
  const authorById = new Map(authorRows.map((u) => [u.id, u]));
  const tribeById = new Map(tribeRows.map((t) => [t.id, t]));
  const flairById = new Map(flairRows.map((f) => [f.id, f]));

  return Promise.all(posts.map((p) => {
    const author = authorById.get(p.authorId);
    const access = accessMap.get(p.authorId);
    // Auteur absent du lot : profil masqué même si les défauts diraient
    // visible (même garde !!author que l'hydratation unitaire).
    const canSeeProfile = Boolean(author) && (access?.discoverable ?? false) && (access?.profile ?? false);
    const pre: PreloadedPost = {
      author,
      tribe: p.tribeId ? tribeById.get(p.tribeId) ?? null : null,
      flair: p.flairId ? flairById.get(p.flairId) ?? null : null,
      deltas: deltasMap.get(p.id) ?? noDeltas(),
      canSeeProfile,
      canSeePhotos: canSeeProfile && (access?.photos ?? false),
    };
    return hydratePost(p, viewerId, { liked: likedSet.has(p.id), saved: savedSet.has(p.id), vote: voteMap.get(p.id) ?? 0 }, false, pre);
  }));
}

/** POST /api/posts/:id/like — toggle. */
export async function toggleLike(userId: string, postId: string): Promise<{ liked: boolean; likes: number }> {
  const [post] = await db.select({ status: schema.posts.status, authorId: schema.posts.authorId, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, userId);
  if (post.tribeId) await assertCanWriteInTribe(post.tribeId, userId);

  const existing = await db.select().from(schema.postLikes).where(and(eq(schema.postLikes.postId, postId), eq(schema.postLikes.userId, userId))).limit(1);
  if (existing[0]) {
    await db.delete(schema.postLikes).where(and(eq(schema.postLikes.postId, postId), eq(schema.postLikes.userId, userId)));
    await decrementCounter(postId, 'likes');
    return { liked: false, likes: await counterValue(postId, 'likes') };
  }

  // Insertion atomique : un like simultané déjà présent n'est pas une erreur, et une vraie panne de base n'est plus avalée.
  const inserted = await db.insert(schema.postLikes).values({ postId, userId }).onConflictDoNothing().returning({ postId: schema.postLikes.postId });
  if (inserted.length === 0) return { liked: true, likes: await counterValue(postId, 'likes') };
  await incrementCounter(postId, 'likes');
  await createNotification({
    userId: post.authorId,
    actorId: userId,
    type: 'like',
    action: 'post_liked',
    target: postId,
  });
  return { liked: true, likes: await counterValue(postId, 'likes') };
}

async function counterValue(postId: string, counter: 'likes' | 'saves' | 'shares' | 'comments' | 'views'): Promise<number> {
  const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  const deltas = await getCounterDeltas(postId);
  return (post?.[counter] ?? 0) + deltas[counter];
}

/** POST /api/posts/:id/comments. */
export async function addComment(userId: string, postId: string, input: CreateCommentInput): Promise<{ commentId: string }> {
  const [post] = await db.select({ status: schema.posts.status, authorId: schema.posts.authorId, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, userId);
  if (post.tribeId) await assertCanWriteInTribe(post.tribeId, userId);

  let parentAuthorId: string | null = null;
  if (input.parentId) {
    const [parent] = await db.select({ id: schema.comments.id, userId: schema.comments.userId }).from(schema.comments)
      .where(and(eq(schema.comments.id, input.parentId), eq(schema.comments.postId, postId))).limit(1);
    if (!parent) throw AppError.notFound('Commentaire parent introuvable', 'PARENT_NOT_FOUND');
    parentAuthorId = parent.userId;
  }

  const moderation = moderateText(input.text);
  const [comment] = await db
    .insert(schema.comments)
    .values({ postId, userId, parentId: input.parentId ?? null, text: input.text, status: moderation.flag ? 'flagged' : 'published' })
    .returning();

  await incrementCounter(postId, 'comments');
  if (!comment) throw AppError.badRequest('Échec de création du commentaire', 'COMMENT_CREATE_FAILED');
  await enqueueModerationScan('comment', comment.id);
  await createNotification({
    userId: post.authorId,
    actorId: userId,
    type: 'comment',
    action: 'post_commented',
    target: postId,
    metadata: { commentId: comment.id },
  });
  if (parentAuthorId && parentAuthorId !== post.authorId) {
    await createNotification({
      userId: parentAuthorId,
      actorId: userId,
      type: 'comment',
      action: 'comment_replied',
      target: postId,
      metadata: { commentId: comment.id, parentId: input.parentId },
    });
  }
  return { commentId: comment.id };
}

/**
 * GET /api/posts/:id/comments.
 * `new` : pagination par curseur de date (comportement historique). Les autres tris renvoient l'arbre
 * (racines puis réponses) trié par `best` / `top` / `old` ; le curseur est alors un décalage numérique.
 * Chaque commentaire porte `ups`, `downs`, `score` et le vote du lecteur (`myVote`).
 */
export async function listComments(postId: string, cursor: string | undefined, limit: number, viewerId: string, sort: CommentSort = 'new'): Promise<{ comments: Array<Record<string, unknown>>; nextCursor: string | null }> {
  const guestCacheKey = !viewerId
    ? `comments:guest:${postId}:${sort}:${limit}:${cursor ?? ''}`
    : null;
  if (guestCacheKey) {
    const cached = await redis.get(guestCacheKey);
    if (cached) return JSON.parse(cached) as { comments: Array<Record<string, unknown>>; nextCursor: string | null };
  }

  const [post] = await db.select({ status: schema.posts.status, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, viewerId);

  const baseSelect = {
    id: schema.comments.id,
    postId: schema.comments.postId,
    parentId: schema.comments.parentId,
    text: schema.comments.text,
    status: schema.comments.status,
    likes: schema.comments.likes,
    createdAt: schema.comments.createdAt,
    author: { id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar },
  };
  const visible = and(eq(schema.comments.postId, postId), eq(schema.comments.status, 'published'));

  let rows;
  let nextCursor: string | null = null;
  if (sort === 'new') {
    const fetched = await db.select(baseSelect).from(schema.comments).innerJoin(schema.users, eq(schema.users.id, schema.comments.userId))
      .where(and(visible, cursor ? lt(schema.comments.createdAt, new Date(cursor)) : undefined))
      .orderBy(desc(schema.comments.createdAt)).limit(limit + 1);
    rows = fetched.slice(0, limit);
    nextCursor = fetched.length > limit ? rows[rows.length - 1]?.createdAt.toISOString() ?? null : null;
  } else {
    rows = await db.select(baseSelect).from(schema.comments).innerJoin(schema.users, eq(schema.users.id, schema.comments.userId))
      .where(visible).orderBy(desc(schema.comments.createdAt)).limit(MAX_RANKED_COMMENTS);
  }

  const ids = rows.map((r) => r.id);
  const tallies = ids.length > 0
    ? await db.select({ commentId: schema.commentVotes.commentId, ups: sql<number>`COUNT(*) FILTER (WHERE value = 1)::int`, downs: sql<number>`COUNT(*) FILTER (WHERE value = -1)::int` })
        .from(schema.commentVotes).where(inArray(schema.commentVotes.commentId, ids)).groupBy(schema.commentVotes.commentId)
    : [];
  const mine = viewerId && ids.length > 0
    ? await db.select({ commentId: schema.commentVotes.commentId, value: schema.commentVotes.value }).from(schema.commentVotes)
        .where(and(inArray(schema.commentVotes.commentId, ids), eq(schema.commentVotes.userId, viewerId)))
    : [];
  const tallyBy = new Map(tallies.map((t) => [t.commentId, t]));
  const myVoteBy = new Map(mine.map((m) => [m.commentId, m.value]));
  const withVotes = await Promise.all(rows.map(async (r) => {
    const t = tallyBy.get(r.id);
    const ups = t?.ups ?? 0;
    const downs = t?.downs ?? 0;
    const sanitized = await (async () => {
      if (!r.author?.id || r.author.id === viewerId) return r.author;
      if (!(await canViewProfile(viewerId, r.author.id))) {
        return { ...r.author, name: 'Utilisateur', username: 'user', avatar: null };
      }
      if (!(await canViewField(viewerId, r.author.id, 'photos'))) {
        return { ...r.author, avatar: null };
      }
      return r.author;
    })();
    return { ...r, author: sanitized, ups, downs, score: ups - downs, myVote: myVoteBy.get(r.id) ?? 0 };
  }));

  const result = sort === 'new'
    ? { comments: withVotes, nextCursor }
    : (() => {
        const ordered = sortCommentTree(withVotes, sort);
        const offset = cursor && /^\d+$/.test(cursor) ? Number(cursor) : 0;
        const page = ordered.slice(offset, offset + limit);
        return { comments: page, nextCursor: offset + limit < ordered.length ? String(offset + limit) : null };
      })();

  if (guestCacheKey) await redis.set(guestCacheKey, JSON.stringify(result), 'EX', 30);
  return result;
}

/**
 * Commentaires écrits par un auteur, quelque soit l'auteur du post commenté.
 * Pagination par curseur de date ; posts supprimés, flaggués, privés ou dont le
 * profil n'est pas consultable sont filtrés avant réponse.
 */
export async function listCommentsByAuthor(
  authorId: string,
  viewerId: string,
  limit: number,
  cursor?: string,
): Promise<{ comments: Array<Record<string, unknown>>; nextCursor: string | null }> {
  const fetched = await db
    .select({
      id: schema.comments.id,
      text: schema.comments.text,
      createdAt: schema.comments.createdAt,
      postId: schema.posts.id,
      postText: schema.posts.text,
      postAuthorId: schema.posts.authorId,
      postStatus: schema.posts.status,
      tribeId: schema.posts.tribeId,
    })
    .from(schema.comments)
    .innerJoin(schema.posts, eq(schema.posts.id, schema.comments.postId))
    .where(and(
      eq(schema.comments.userId, authorId),
      eq(schema.comments.status, 'published'),
      cursor ? lt(schema.comments.createdAt, new Date(cursor)) : undefined,
    ))
    .orderBy(desc(schema.comments.createdAt))
    .limit(limit + 1);

  const tribeIds = [...new Set(fetched.map((r) => r.tribeId).filter((id): id is string => Boolean(id)))];
  const hiddenTribes = await unreadableTribeIds(tribeIds, viewerId);
  const postAuthorIds = [...new Set(fetched.map((r) => r.postAuthorId))];
  const permissions = await viewableFieldsFor(viewerId, postAuthorIds);

  const visible = fetched.filter((r) =>
    (r.postStatus !== 'flagged' || r.postAuthorId === viewerId) &&
    r.postStatus === 'published' &&
    !(r.tribeId && hiddenTribes.has(r.tribeId)) &&
    permissions.get(r.postAuthorId)?.profile === true,
  );
  const rows = visible.slice(0, limit);
  const nextCursor = visible.length > limit
    ? rows[rows.length - 1]?.createdAt.toISOString() ?? null
    : null;

  return {
    comments: rows.map((r) => ({
      id: r.id,
      text: r.text,
      createdAt: r.createdAt.toISOString(),
      postId: r.postId,
      postTitle: r.postText?.slice(0, 120) ?? 'Post',
    })),
    nextCursor,
  };
}

/** PATCH /api/posts/:id/comments/:commentId — auteur ou modérateur. */
export async function updateComment(userId: string, postId: string, commentId: string, text: string): Promise<{ updated: boolean }> {
  const [post] = await db.select({ status: schema.posts.status, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, userId);
  const [comment] = await db.select({ id: schema.comments.id, userId: schema.comments.userId, status: schema.comments.status }).from(schema.comments)
    .where(and(eq(schema.comments.id, commentId), eq(schema.comments.postId, postId))).limit(1);
  if (!comment || comment.status !== 'published') throw AppError.notFound('Commentaire introuvable', 'COMMENT_NOT_FOUND');
  if (comment.userId !== userId && post.tribeId) await assertCanWriteInTribe(post.tribeId, userId);
  else if (comment.userId !== userId) throw AppError.forbidden('Vous ne pouvez pas modifier ce commentaire', 'COMMENT_EDIT_FORBIDDEN');
  const moderation = moderateText(text);
  await db.update(schema.comments).set({ text, status: moderation.flag ? 'flagged' : 'published' }).where(eq(schema.comments.id, commentId));
  await enqueueModerationScan('comment', commentId);
  return { updated: true };
}

/** DELETE /api/posts/:id/comments/:commentId — auteur ou modérateur. */
export async function deleteComment(userId: string, postId: string, commentId: string): Promise<{ deleted: boolean }> {
  const [post] = await db.select({ status: schema.posts.status, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, userId);
  const [comment] = await db.select({ id: schema.comments.id, userId: schema.comments.userId, status: schema.comments.status }).from(schema.comments)
    .where(and(eq(schema.comments.id, commentId), eq(schema.comments.postId, postId))).limit(1);
  if (!comment || comment.status !== 'published') throw AppError.notFound('Commentaire introuvable', 'COMMENT_NOT_FOUND');
  if (comment.userId !== userId && post.tribeId) await assertCanWriteInTribe(post.tribeId, userId);
  else if (comment.userId !== userId) throw AppError.forbidden('Vous ne pouvez pas supprimer ce commentaire', 'COMMENT_DELETE_FORBIDDEN');
  await db.update(schema.comments).set({ status: 'deleted' }).where(eq(schema.comments.id, commentId));
  await decrementCounter(postId, 'comments');
  await redis.del(`comments:guest:${postId}`);
  return { deleted: true };
}

/** POST /api/posts/:id/comments/:commentId/vote — bascule +1 / -1 (même valeur = retrait). */
export async function voteComment(userId: string, postId: string, commentId: string, value: 1 | -1): Promise<{ myVote: number; score: number; ups: number; downs: number }> {
  // Mêmes garde-fous que la lecture et que addComment : post visible, commentaire publié, pas de sanction de tribu.
  const [post] = await db.select({ status: schema.posts.status, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, userId);
  const [comment] = await db.select({ id: schema.comments.id, status: schema.comments.status }).from(schema.comments)
    .where(and(eq(schema.comments.id, commentId), eq(schema.comments.postId, postId))).limit(1);
  if (!comment || comment.status !== 'published') throw AppError.notFound('Commentaire introuvable', 'COMMENT_NOT_FOUND');
  if (post.tribeId) await assertCanWriteInTribe(post.tribeId, userId);

  const [existing] = await db.select().from(schema.commentVotes)
    .where(and(eq(schema.commentVotes.commentId, commentId), eq(schema.commentVotes.userId, userId))).limit(1);
  if (existing && existing.value === value) {
    await db.delete(schema.commentVotes).where(and(eq(schema.commentVotes.commentId, commentId), eq(schema.commentVotes.userId, userId)));
  } else {
    await db.insert(schema.commentVotes).values({ commentId, userId, value })
      .onConflictDoUpdate({ target: [schema.commentVotes.commentId, schema.commentVotes.userId], set: { value, updatedAt: new Date() } });
  }

  const [t] = await db.select({ ups: sql<number>`COUNT(*) FILTER (WHERE value = 1)::int`, downs: sql<number>`COUNT(*) FILTER (WHERE value = -1)::int` })
    .from(schema.commentVotes).where(eq(schema.commentVotes.commentId, commentId));
  const ups = t?.ups ?? 0;
  const downs = t?.downs ?? 0;
  return { myVote: existing && existing.value === value ? 0 : value, score: ups - downs, ups, downs };
}

/** POST /api/posts/:id/share — une seule fois par utilisateur. */
export async function sharePost(userId: string, postId: string): Promise<{ shared: boolean; shares: number }> {
  const [post] = await db.select({ status: schema.posts.status, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, userId);
  if (post.tribeId) await assertCanWriteInTribe(post.tribeId, userId);

  // Insertion atomique : un partage déjà présent n'est pas une erreur, et une vraie panne de base n'est plus avalée.
  const inserted = await db.insert(schema.shares).values({ postId, userId }).onConflictDoNothing().returning({ postId: schema.shares.postId });
  if (inserted.length === 0) return { shared: false, shares: await counterValue(postId, 'shares') };
  await incrementCounter(postId, 'shares');
  return { shared: true, shares: await counterValue(postId, 'shares') };
}

/** POST /api/posts/:id/save — toggle signet. */
export async function toggleSave(userId: string, postId: string): Promise<{ saved: boolean; saves: number }> {
  const [post] = await db.select({ status: schema.posts.status, tribeId: schema.posts.tribeId }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  await assertCanReadTribePost(post.tribeId, userId);

  const existing = await db.select().from(schema.saves).where(and(eq(schema.saves.postId, postId), eq(schema.saves.userId, userId))).limit(1);
  if (existing[0]) {
    await db.delete(schema.saves).where(and(eq(schema.saves.postId, postId), eq(schema.saves.userId, userId)));
    await decrementCounter(postId, 'saves');
    return { saved: false, saves: await counterValue(postId, 'saves') };
  }
  const inserted = await db.insert(schema.saves).values({ postId, userId }).onConflictDoNothing().returning({ postId: schema.saves.postId });
  if (inserted.length > 0) await incrementCounter(postId, 'saves');
  return { saved: true, saves: await counterValue(postId, 'saves') };
}

/** DELETE /api/posts/:id/save — retire le signet (idempotent : n'en crée jamais un). */
export async function removeSave(userId: string, postId: string): Promise<{ saved: boolean; saves: number }> {
  const removed = await db.delete(schema.saves).where(and(eq(schema.saves.postId, postId), eq(schema.saves.userId, userId))).returning({ postId: schema.saves.postId });
  if (removed.length > 0) await decrementCounter(postId, 'saves');
  return { saved: false, saves: await counterValue(postId, 'saves') };
}

/** Curseur stable des enregistrements : date de sauvegarde + identifiant de post. */
function parseSaveCursor(raw?: string): { at: Date; postId: string } | null {
  if (!raw) return null;
  const [date, postId] = raw.split('|');
  if (!date || !postId) return null;
  const at = new Date(date);
  if (Number.isNaN(at.getTime())) return null;
  return { at, postId };
}

/** GET /api/posts/saves/list — posts enregistrés par l'utilisateur, paginés. */
export async function listSaves(
  userId: string,
  limit = 20,
  cursor?: string,
): Promise<{ posts: HydratedPost[]; nextCursor: string | null }> {
  const parsed = parseSaveCursor(cursor);
  const rows = await db
    .select({ postId: schema.saves.postId, createdAt: schema.saves.createdAt })
    .from(schema.saves)
    .where(and(
      eq(schema.saves.userId, userId),
      parsed ? or(
        lt(schema.saves.createdAt, parsed.at),
        and(eq(schema.saves.createdAt, parsed.at), lt(schema.saves.postId, parsed.postId)),
      ) : undefined,
    ))
    .orderBy(desc(schema.saves.createdAt), desc(schema.saves.postId))
    .limit(limit + 1);
  if (rows.length === 0) return { posts: [], nextCursor: null };

  const page = rows.slice(0, limit);
  const hydrated = await getPostsByIds(page.map((r) => r.postId), userId);
  const byId = new Map(hydrated.map((post) => [post.id, post]));
  // Les posts supprimés ou inaccessibles sont ignorés sans décaler le curseur.
  const posts = page.map((r) => byId.get(r.postId)).filter((post): post is HydratedPost => Boolean(post));
  const last = page[page.length - 1];
  return {
    posts,
    nextCursor: rows.length > limit && last ? `${last.createdAt.toISOString()}|${last.postId}` : null,
  };
}

/** GET /api/users/:id/posts — publications d'un auteur (visibilité de tribu appliquée). */
export async function listUserPosts(
  authorId: string,
  viewerId: string,
  limit = 20,
  cursor?: string,
): Promise<{ posts: HydratedPost[]; nextCursor: string | null }> {
  const offset = cursor ? parseInt(cursor, 10) || 0 : 0;
  const rows = await db
    .select({ id: schema.posts.id })
    .from(schema.posts)
    .where(and(eq(schema.posts.authorId, authorId), eq(schema.posts.status, 'published')))
    .orderBy(desc(schema.posts.createdAt))
    .limit(limit + 1)
    .offset(offset);
  const hasMore = rows.length > limit;
  const pageIds = rows.slice(0, limit).map((r) => r.id);
  // getPostsByIds applique la visibilité de tribu et conserve l'ordre des ids fournis.
  const posts = await getPostsByIds(pageIds, viewerId);
  return { posts, nextCursor: hasMore ? String(offset + limit) : null };
}

/** PATCH /api/posts/:id — édition par l'auteur (titre, contenu, lien, tags, sondage). */
export async function updatePost(userId: string, postId: string, input: UpdatePostInput): Promise<HydratedPost> {
  const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  if (post.authorId !== userId) throw AppError.forbidden('Vous ne pouvez pas modifier ce post', 'POST_EDIT_FORBIDDEN');
  if (post.type === 'Repost') throw AppError.badRequest('Un repost ne peut pas être modifié', 'REPOST_NOT_EDITABLE');

  const title = input.title !== undefined ? input.title : post.title ?? undefined;
  const body = input.body !== undefined ? input.body : post.body ?? undefined;
  const linkUrl = input.linkUrl !== undefined ? input.linkUrl : post.linkUrl ?? undefined;

  // Re-valide les règles du type sur l'état résultant (pas seulement sur les champs envoyés).
  if (post.type === 'Text' && !body?.trim()) throw AppError.badRequest('Un post Text nécessite un contenu', 'BODY_REQUIRED');
  if (['discussion', 'story', 'recommendation'].includes(post.type) && !body?.trim()) {
    throw AppError.badRequest('Ce type de publication nécessite un contenu', 'BODY_REQUIRED');
  }
  if (post.type === 'question' && !body?.trim()) throw AppError.badRequest('Un post question nécessite un contenu', 'BODY_REQUIRED');
  if (post.type === 'announcement' && !title?.trim()) throw AppError.badRequest('Un post annonce nécessite un titre', 'TITLE_REQUIRED');
  if (post.type === 'resource' && !linkUrl && !body?.trim()) throw AppError.badRequest('Un post ressource nécessite une URL ou un contenu', 'RESOURCE_REQUIRED');
  if (post.type === 'Link') {
    if (!linkUrl) throw AppError.badRequest('Un post Link nécessite une URL', 'LINK_REQUIRED');
    if (!isValidPublicUrl(linkUrl)) throw AppError.badRequest('URL invalide : seules les URLs publiques (http/https) sont acceptées', 'INVALID_URL');
  }

  const moderation = moderatePost(title ?? '', body);
  const status = moderation.flag ? 'flagged' : post.status === 'flagged' ? 'published' : post.status;
  const tags = input.tags ?? post.tags ?? [];

  // Le post et le sondage forment une seule unité métier : si la validation du
  // sondage échoue, les champs du post sont également annulés.
  await db.transaction(async (tx) => {
    if (post.type === 'poll') {
      await updatePollForPost(
        postId,
        {
          question: input.pollQuestion,
          options: input.pollOptions,
          closesAt: input.pollClosesAt,
        },
        tx as unknown as typeof db,
      );
    }

    await tx
      .update(schema.posts)
      .set({
        title: title ?? null,
        body: body ?? null,
        linkUrl: linkUrl ?? null,
        tags,
        status,
        updatedAt: new Date(),
      })
      .where(eq(schema.posts.id, postId));
  });

  await redis.del(postCacheKey(postId));
  await redis.del(guestPostCacheKey(postId));
  if (status === 'published' && post.tribeId) {
    const [tribeRow] = await db.select({ visibility: schema.tribes.visibility }).from(schema.tribes).where(eq(schema.tribes.id, post.tribeId)).limit(1);
    if (tribeRow?.visibility !== 'private') {
      await enqueueSearchIndex(postId);
      await enqueuePostEmbedding(postId);
    }
  } else if (status === 'published') {
    await enqueueSearchIndex(postId);
    await enqueuePostEmbedding(postId);
  }

  return getPostById(postId, userId);
}

/** DELETE /api/posts/:id — soft delete (auteur ou admin). */
export async function deletePost(userId: string, postId: string): Promise<void> {
  const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  if (!post) throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');

  const isAuthor = post.authorId === userId;
  let isModerator = false;
  if (post.tribeId) {
    const [membership] = await db
      .select({ role: schema.tribeMembers.role })
      .from(schema.tribeMembers)
      .where(and(eq(schema.tribeMembers.tribeId, post.tribeId), eq(schema.tribeMembers.userId, userId)))
      .limit(1);
    isModerator = Boolean(membership?.role === 'owner' || (membership?.role?.startsWith('moderator') && membership.role.includes('delete')));
  }

  if (!isAuthor && !isModerator) {
    throw AppError.forbidden('Vous ne pouvez pas supprimer ce post', 'POST_DELETE_FORBIDDEN');
  }

  await db.update(schema.posts).set({ status: 'deleted' }).where(eq(schema.posts.id, postId));
  await redis.del(postCacheKey(postId));
}
