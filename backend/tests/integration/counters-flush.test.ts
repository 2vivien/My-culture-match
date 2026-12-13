import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { redis } from '../../src/infrastructure/redis';
import { db, schema } from '../../src/infrastructure/database';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import { dirtySetKey, flushCounters, getCounterDeltas, incrementCounter } from '../../src/modules/feed/counters';

/**
 * #171 — le vidage Redis → Postgres ne doit perdre aucun incrément, même quand des likes arrivent pendant le vidage.
 * Redis et Postgres réels : l'ancienne version (MGET → UPDATE → DEL) perdait les incréments arrivés entre MGET et DEL.
 */
const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function createPost(): Promise<string> {
  const email = `counters-${unique()}@example.com`;
  const ip = `10.71.${Math.floor(Math.random() * 200)}.1`;
  await testRequest(app, '/api/auth/send-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email }) });
  const raw = await redis.get(`otp:${email}`);
  const { code } = JSON.parse(raw ?? '{}') as { code: string };
  await testRequest(app, '/api/auth/verify-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email, code }) });
  const [user] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
  const [post] = await db.insert(schema.posts).values({ authorId: user!.id, type: 'Text', title: 'Compteurs' }).returning({ id: schema.posts.id });
  return post!.id;
}

async function likesInDb(postId: string): Promise<number> {
  const [row] = await db.select({ likes: schema.posts.likes }).from(schema.posts).where(eq(schema.posts.id, postId)).limit(1);
  return row!.likes;
}

beforeAll(async () => {
  await redis.flushall();
});

afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
});

describe('#171 — vidage des compteurs sans perte', () => {
  it('aucun like perdu quand 500 likes arrivent pendant des vidages répétés', async () => {
    const postId = await createPost();
    const TOTAL = 500;

    let stop = false;
    const flusher = (async () => {
      while (!stop) {
        await flushCounters([postId]);
        await new Promise((r) => setTimeout(r, 1));
      }
    })();
    const writers = Array.from({ length: TOTAL }, () => incrementCounter(postId, 'likes'));
    await Promise.all(writers);
    stop = true;
    await flusher;

    // État affiché = base + delta en attente : il doit valoir exactement le nombre de likes.
    const pending = (await getCounterDeltas(postId)).likes;
    expect((await likesInDb(postId)) + pending).toBe(TOTAL);

    // Un dernier vidage met tout en base et retire le post de l'ensemble sale.
    await flushCounters([postId]);
    expect(await likesInDb(postId)).toBe(TOTAL);
    expect((await getCounterDeltas(postId)).likes).toBe(0);
    expect(await redis.zscore(dirtySetKey, postId)).toBeNull();
  });
});
