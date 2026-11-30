import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { redis } from '../../src/infrastructure/redis';
import { db, schema } from '../../src/infrastructure/database';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import { CELEBRITY_FOLLOWER_THRESHOLD, fanoutPostToFollowers, getFollowers } from '../../src/modules/feed/fanout';
import { getFeed } from '../../src/modules/feed/feed.service';

/**
 * #173 — au-delà du seuil « célébrité », la publication n'est pas poussée dans le fil des abonnés :
 * `getFeed('following')` doit aller chercher ces posts à la demande. Postgres et Redis réels.
 */
const unique = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;

async function createUser(prefix: string, extra: Partial<typeof schema.users.$inferInsert> = {}): Promise<string> {
  const tag = `${prefix}${unique()}`;
  const [u] = await db.insert(schema.users).values({ email: `${tag}@example.com`, name: tag, username: tag, profileCompleted: true, ...extra }).returning({ id: schema.users.id });
  return u!.id;
}

beforeAll(async () => {
  await redis.flushall();
});

afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
});

describe('#173 — fil Abonnements hybride', () => {
  it('un abonné voit les posts d’un compte populaire alors que la publication n’a pas été poussée', async () => {
    const star = await createUser('star', { followersCount: CELEBRITY_FOLLOWER_THRESHOLD + 1 });
    const fan = await createUser('fan');
    await db.insert(schema.follows).values({ followerId: fan, followingId: star, status: 'ACCEPTED' });
    const [post] = await db.insert(schema.posts).values({ authorId: star, type: 'Text', title: 'Annonce' }).returning({ id: schema.posts.id });

    // Simule un compte au-delà du seuil : le push est sauté.
    const ids = Array.from({ length: CELEBRITY_FOLLOWER_THRESHOLD }, (_, i) => `bulk-${i}`);
    await redis.sadd(`followers:${star}`, ...ids);
    expect((await fanoutPostToFollowers(post!.id, star)).skipped).toBe(true);

    const feed = await getFeed(fan, 'following', 20);
    expect(feed.posts.map((p) => p.id)).toContain(post!.id);
  });

  it('une demande d’abonnement en attente ne reçoit pas les posts (relecture depuis la base)', async () => {
    const priv = await createUser('priv', { isPrivate: true });
    const pending = await createUser('pending');
    const accepted = await createUser('accepted');
    await db.insert(schema.follows).values([
      { followerId: pending, followingId: priv, status: 'PENDING' },
      { followerId: accepted, followingId: priv, status: 'ACCEPTED' },
    ]);
    await redis.del(`followers:${priv}`); // force la relecture depuis Postgres
    const followers = await getFollowers(priv);
    expect(followers).toContain(accepted);
    expect(followers).not.toContain(pending);
  });

  it('sans compte populaire suivi, le fil reste celui poussé à la publication', async () => {
    const author = await createUser('author');
    const reader = await createUser('reader');
    await db.insert(schema.follows).values({ followerId: reader, followingId: author, status: 'ACCEPTED' });
    await redis.sadd(`followers:${author}`, reader);
    const [post] = await db.insert(schema.posts).values({ authorId: author, type: 'Text', title: 'Bonjour' }).returning({ id: schema.posts.id });
    await fanoutPostToFollowers(post!.id, author);
    const feed = await getFeed(reader, 'following', 20);
    expect(feed.posts.map((p) => p.id)).toEqual([post!.id]);
    await db.delete(schema.posts).where(eq(schema.posts.id, post!.id));
  });
});
