import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { createSession } from '../../src/modules/auth/session.service';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();
const uniq = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
const auth = (t: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${t}` });
const json = async <T>(r: Response) => (await r.json()) as T;
const call = (t: string, method: string, path: string, body?: unknown) =>
  testRequest(app, path, { method, headers: auth(t), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
async function makeUser(prefix: string) {
  const tag = `${prefix}${uniq()}`;
  const [u] = await db.insert(schema.users).values({ email: `${tag}@example.com`, name: tag, username: tag }).returning({ id: schema.users.id });
  return { id: u!.id, token: await createSession(u!.id) };
}
async function befriend(a: { id: string }, b: { id: string }) {
  await db.insert(schema.follows).values([{ followerId: a.id, followingId: b.id }, { followerId: b.id, followingId: a.id }]);
}
type User = Awaited<ReturnType<typeof makeUser>>;
let me: User, friend: User, other: User, stranger: User;
const audienceOf = async (t: string) => (await json<{ members: Array<{ id: string }> }>(await call(t, 'GET', '/api/location/audience'))).members.map((m) => m.id);
const modeOf = async (t: string) => (await json<{ settings: { audienceMode: string } }>(await call(t, 'GET', '/api/location/settings'))).settings.audienceMode;
beforeAll(async () => {
  await redis.flushall();
  [me, friend, other, stranger] = await Promise.all([makeUser('ame'), makeUser('afr'), makeUser('aot'), makeUser('ast')]);
  await befriend(me, friend);
  await befriend(me, other);
}, 120_000);
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
}, 120_000);

describe('PUT /api/location/audience — sauvegarde atomique', () => {
  it('écrit mode et liste en une transaction et relit l’état depuis la base', async () => {
    const res = await call(me.token, 'PUT', '/api/location/audience', { mode: 'selected', userIds: [friend.id, friend.id, me.id] });
    expect(res.status).toBe(200);
    const body = await json<{ settings: { audienceMode: string }; audience: { members: Array<{ id: string }> } }>(res);
    expect(body.settings.audienceMode).toBe('selected');
    expect(body.audience.members.map((m) => m.id)).toEqual([friend.id]);
    expect(await modeOf(me.token)).toBe('selected');
    expect(await audienceOf(me.token)).toEqual([friend.id]);
  }, 60_000);

  it('le passage à default vide la liste dans la même transaction', async () => {
    const res = await call(me.token, 'PUT', '/api/location/audience', { mode: 'default', userIds: [friend.id] });
    expect((await json<{ settings: { audienceMode: string }; audience: { members: unknown[] } }>(res)).audience.members).toEqual([]);
    expect(await modeOf(me.token)).toBe('default');
    expect(await audienceOf(me.token)).toEqual([]);
  }, 60_000);

  it('refuse un non-suivi et laisse l’état précédent intact', async () => {
    expect((await call(me.token, 'PUT', '/api/location/audience', { mode: 'selected', userIds: [stranger.id] })).status).toBe(400);
    expect(await modeOf(me.token)).toBe('default');
    expect(await audienceOf(me.token)).toEqual([]);
  }, 60_000);

  it('garde le contrat historique memberIds et valide le corps', async () => {
    expect((await call(me.token, 'PUT', '/api/location/audience', { memberIds: [other.id] })).status).toBe(200);
    expect(await audienceOf(me.token)).toEqual([other.id]);
    expect((await call(me.token, 'PUT', '/api/location/audience', { mode: 'unknown' })).status).toBe(400);
  }, 60_000);
});
