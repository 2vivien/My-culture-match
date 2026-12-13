import { and, eq, gt, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';

export const CELEBRITY_FOLLOWER_THRESHOLD = 10_000;
const FEED_TRIM = 1_000;
const FANOUT_BATCH = 500;

const followersKey = (authorId: string) => `followers:${authorId}`;
export const followingKey = (userId: string) => `feed:following:${userId}`;

/** Récupère les followerIds d'un auteur (Redis, sinon fallback DB). */
export async function getFollowers(authorId: string): Promise<string[]> {
  const cached = await redis.smembers(followersKey(authorId));
  if (cached.length > 0) return cached;

  const rows = await db
    .select({ followerId: schema.follows.followerId })
    .from(schema.follows)
    // Seuls les abonnements acceptés : une demande en attente (compte privé) ne doit pas recevoir les posts.
    .where(and(eq(schema.follows.followingId, authorId), eq(schema.follows.status, 'ACCEPTED')));
  const ids = rows.map((r) => r.followerId);
  if (ids.length > 0) {
    await redis.sadd(followersKey(authorId), ...ids);
    await redis.expire(followersKey(authorId), 24 * 60 * 60);
  }
  return ids;
}

/** Maintenir la liste des followers en Redis (appelé sur follow/unfollow). */
export async function addFollower(authorId: string, followerId: string): Promise<void> {
  await redis.sadd(followersKey(authorId), followerId);
}
export async function removeFollower(authorId: string, followerId: string): Promise<void> {
  await redis.srem(followersKey(authorId), followerId);
}

const acceptedFollowersWhere = (authorId: string) =>
  and(eq(schema.follows.followingId, authorId), eq(schema.follows.status, 'ACCEPTED'));

/**
 * Nombre d'abonnés acceptés SANS matérialiser la liste (#352) : SCARD sur le cache
 * Redis, sinon COUNT en base. Un compte à des millions d'abonnés ne charge jamais
 * la liste complète avant la décision push/pull.
 */
async function acceptedFollowerCount(authorId: string): Promise<number> {
  const cached = await redis.scard(followersKey(authorId));
  if (cached > 0) return cached;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.follows)
    .where(acceptedFollowersWhere(authorId));
  return row?.n ?? 0;
}

/**
 * Itere les abonnés acceptés par lots bornés : SSCAN sur le cache Redis (mémoire
 * bornée au lot), sinon pagination keyset en base (followerId croissant) qui
 * amorce le cache au passage, lot par lot.
 */
async function forEachFollowerBatch(authorId: string, handle: (batch: string[]) => Promise<void>): Promise<void> {
  if ((await redis.scard(followersKey(authorId))) > 0) {
    let cursor = '0';
    do {
      const [next, members] = await redis.sscan(followersKey(authorId), cursor, 'COUNT', FANOUT_BATCH);
      cursor = next;
      if (members.length > 0) await handle(members);
    } while (cursor !== '0');
    return;
  }

  let lastId: string | undefined;
  for (;;) {
    const rows = await db
      .select({ followerId: schema.follows.followerId })
      .from(schema.follows)
      .where(lastId ? and(acceptedFollowersWhere(authorId), gt(schema.follows.followerId, lastId)) : acceptedFollowersWhere(authorId))
      .orderBy(schema.follows.followerId)
      .limit(FANOUT_BATCH);
    const ids = rows.map((r) => r.followerId);
    if (ids.length === 0) return;
    await redis.sadd(followersKey(authorId), ...ids);
    await handle(ids);
    if (ids.length < FANOUT_BATCH) return;
    lastId = ids[ids.length - 1];
  }
}

/**
 * FANOUT PUSH : pousse un post dans le feed following de chaque follower.
 * Le mode push/pull est décidé sur un COUNT (#352) : au-delà du seuil « célébrité »,
 * le push est sauté sans jamais lire la liste complète — ces posts sont lus à la
 * demande par `getFeed` (fil hybride, voir `following.merge.ts`).
 * Sous le seuil, les destinataires sont traités par lots bornés : mémoire
 * constante quelle que soit l'audience, idempotent (ZADD du même membre/score).
 */
export async function fanoutPostToFollowers(postId: string, authorId: string): Promise<{ pushed: number; skipped: boolean }> {
  if ((await acceptedFollowerCount(authorId)) >= CELEBRITY_FOLLOWER_THRESHOLD) {
    return { pushed: 0, skipped: true };
  }

  const score = Date.now();
  let pushed = 0;
  // Ajout + rognage (1 000 derniers posts) dans le même pipeline, par lots : quelques allers-retours au lieu
  // d'un ZREMRANGEBYRANK séquentiel par abonné (#173).
  await forEachFollowerBatch(authorId, async (batch) => {
    const pipe = redis.multi();
    for (const followerId of batch) {
      pipe.zadd(followingKey(followerId), score, postId);
      pipe.zremrangebyrank(followingKey(followerId), 0, -FEED_TRIM - 1);
    }
    await pipe.exec();
    pushed += batch.length;
  });

  return { pushed, skipped: false };
}

/** Inverse du fanout : retire un post des feeds following. */
export async function removeFromFeeds(postId: string): Promise<void> {
  // Approximation : marque le post comme supprimé dans le cache (filtrage à la lecture)
  await redis.set(`post:deleted:${postId}`, '1', 'EX', 30 * 60);
}

/** Liste les followers directement depuis la DB (pour tests). */
export async function getFollowersFromDb(authorId: string): Promise<string[]> {
  const rows = await db
    .select({ followerId: schema.follows.followerId })
    .from(schema.follows)
    // Seuls les abonnements acceptés : une demande en attente (compte privé) ne doit pas recevoir les posts.
    .where(and(eq(schema.follows.followingId, authorId), eq(schema.follows.status, 'ACCEPTED')));
  return rows.map((r) => r.followerId);
}
