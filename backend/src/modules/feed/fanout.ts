import { and, eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';

export const CELEBRITY_FOLLOWER_THRESHOLD = 10_000;
const FEED_TRIM = 1_000;
const FANOUT_CHUNK = 500;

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

/**
 * FANOUT PUSH : pousse un post dans le feed following de chaque follower.
 * Au-delà du seuil « célébrité », le push est sauté : ces posts sont lus à la demande par `getFeed`
 * (fil hybride, voir `following.merge.ts`).
 */
export async function fanoutPostToFollowers(postId: string, authorId: string): Promise<{ pushed: number; skipped: boolean }> {
  const followers = await getFollowers(authorId);

  if (followers.length >= CELEBRITY_FOLLOWER_THRESHOLD) {
    return { pushed: 0, skipped: true };
  }

  const score = Date.now();
  // Ajout + rognage (1 000 derniers posts) dans le même pipeline, par blocs : quelques allers-retours au lieu
  // d'un ZREMRANGEBYRANK séquentiel par abonné (#173).
  for (let i = 0; i < followers.length; i += FANOUT_CHUNK) {
    const pipe = redis.multi();
    for (const followerId of followers.slice(i, i + FANOUT_CHUNK)) {
      pipe.zadd(followingKey(followerId), score, postId);
      pipe.zremrangebyrank(followingKey(followerId), 0, -FEED_TRIM - 1);
    }
    await pipe.exec();
  }

  return { pushed: followers.length, skipped: false };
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
