import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq, lt } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { createSession } from '../../src/modules/auth/session.service';
import { cleanupExpiredMapNotes } from '../../src/modules/location/map-notes.purge';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();
const uniq = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
const auth = (t: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${t}` });
const call = (t: string, method: string, path: string, body?: unknown) =>
  testRequest(app, path, { method, headers: auth(t), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
async function makeUser(prefix: string) {
  const tag = `${prefix}${uniq()}`;
  const [u] = await db.insert(schema.users).values({ email: `${tag}@example.com`, name: tag, username: tag }).returning({ id: schema.users.id });
  return { id: u!.id, name: tag, token: await createSession(u!.id) };
}
type User = Awaited<ReturnType<typeof makeUser>>;
const at = { latitude: 6.37, longitude: 2.39 };
let viewer: User, author: User;
beforeAll(async () => {
  await redis.flushall();
  [viewer, author] = await Promise.all([makeUser('mtv'), makeUser('mta')]);
  await db.insert(schema.follows).values([
    { followerId: viewer.id, followingId: author.id }, { followerId: author.id, followingId: viewer.id },
  ]);
}, 120_000);
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
}, 120_000);

describe('notes de carte — cycle de vie complet', () => {
  it('crée avec l’auteur complet, relit le même DTO puis supprime', async () => {
    const res = await call(author.token, 'POST', '/api/location/notes', { text: 'Note de test', ...at });
    expect(res.status).toBe(201);
    const created = await res.json() as { id: string; author: { id: string; name: string; username: string } };
    expect(created.author).toMatchObject({ id: author.id, name: author.name, username: author.name });
    const listed = await call(viewer.token, 'GET', `/api/location/notes?lat=${at.latitude}&lon=${at.longitude}`);
    const notes = (await listed.json() as { notes: Array<{ id: string; author: typeof created.author }> }).notes;
    expect(notes.find((n) => n.id === created.id)?.author).toEqual(created.author);
    expect((await call(author.token, 'DELETE', `/api/location/notes/${created.id}`)).status).toBe(200);
    expect((await call(author.token, 'DELETE', `/api/location/notes/${created.id}`)).status).toBe(404);
  }, 60_000);

  it('borne les coordonnées mais accepte 0,0', async () => {
    expect((await call(author.token, 'POST', '/api/location/notes', { text: 'x', latitude: 120, longitude: 2 })).status).toBe(400);
    expect((await call(author.token, 'POST', '/api/location/notes', { text: 'x', latitude: 2, longitude: -200 })).status).toBe(400);
    const zero = await call(author.token, 'POST', '/api/location/notes', { text: 'x', latitude: 0, longitude: 0 });
    expect(zero.status).toBe(201);
    const { id } = await zero.json() as { id: string };
    await call(author.token, 'DELETE', `/api/location/notes/${id}`);
  }, 60_000);

  it('purge les lignes expirées par lots bornés', async () => {
    for (let i = 0; i < 10; i += 1) {
      if (await cleanupExpiredMapNotes(1000) === 0) break; // état propre avant le test du batch
    }
    const past = new Date(Date.now() - 60_000);
    await db.insert(schema.mapNotes).values([0, 1, 2].map((i) => ({ userId: author.id, text: `expirée ${i}`, ...at, expiresAt: past })));
    expect(await cleanupExpiredMapNotes(2)).toBe(2);
    expect(await cleanupExpiredMapNotes(2)).toBe(1);
    const remaining = await db.select({ id: schema.mapNotes.id }).from(schema.mapNotes).where(and(eq(schema.mapNotes.userId, author.id), lt(schema.mapNotes.expiresAt, new Date())));
    expect(remaining).toEqual([]);
  }, 60_000);
});
