// Scénario de bout en bout #340 : une position périmée disparaît du nearby et du reach,
// puis réapparaît après un heartbeat valide. Harness DB + session signée (cf. people-nearby-matrix).
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { createSession } from '../../src/modules/auth/session.service';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import { POSITION_FRESHNESS_MS } from '../../src/modules/location/location.policy';

const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;

async function user(prefix: string) {
  const tag = `${prefix}${unique()}`;
  const [u] = await db.insert(schema.users).values({
    email: `${tag}@example.com`, name: 'Awa', username: tag, avatarSeed: 'seed',
    gender: 'female', seeking: 'friendship', birthdate: new Date('1990-01-01'),
    roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
    languages: ['fr', 'fon'], country: 'Bénin', intention: 'dating',
    profileCompleted: true, acceptedTermsAt: new Date(),
  }).returning({ id: schema.users.id });
  return { userId: u!.id, token: await createSession(u!.id) };
}

type U = Awaited<ReturnType<typeof user>>;
const call = (u: U, method: string, path: string, body?: unknown) => testRequest(app, path, {
  method, headers: { 'content-type': 'application/json', Authorization: `Bearer ${u.token}` },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const nearby = async (viewer: U): Promise<string[]> => {
  const res = await call(viewer, 'GET', '/api/location/nearby');
  expect(res.status).toBe(200);
  return ((await res.json()) as { people: Array<{ id: string }> }).people.map((p) => p.id);
};
const reach = async (u: U) => ((await (await call(u, 'GET', '/api/location/reach')).json()) as { count: number; scope: string; openToStrangers: boolean });

const ORIGIN = { latitude: 6.37, longitude: 2.39 };
const NEAR = { latitude: 6.4, longitude: 2.4 };

beforeAll(async () => { await redis.flushall(); });
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
});

describe('fraîcheur de la position partagée (#340)', () => {
  it('masque puis restaure uniquement après un heartbeat valide, sans modifier les réglages', async () => {
    const b = await user('vf');
    const a = await user('vf');
    for (const [u, pos] of [[b, ORIGIN], [a, NEAR]] as const) {
      expect((await call(u, 'PATCH', '/api/users/me/location', { ...pos, enabled: true, consent: true })).status).toBe(200);
      expect((await call(u, 'PATCH', '/api/location/settings', { visibility: 'everyone' })).status).toBe(200);
    }
    expect((await call(a, 'POST', '/api/location/heartbeat', NEAR)).status).toBe(200);
    expect(await nearby(b)).toContain(a.userId);
    expect(await reach(a)).toMatchObject({ scope: 'everyone', openToStrangers: true });

    await db.update(schema.users).set({ locationUpdatedAt: new Date(Date.now() - POSITION_FRESHNESS_MS - 1000) })
      .where(eq(schema.users.id, a.userId));
    expect(await nearby(b)).not.toContain(a.userId);
    expect(await reach(a)).toMatchObject({ count: 0, scope: 'none', openToStrangers: false });
    const [row] = await db.select({ sharing: schema.users.locationSharingEnabled, lat: schema.users.latitude })
      .from(schema.users).where(eq(schema.users.id, a.userId));
    expect(row).toMatchObject({ sharing: true, lat: NEAR.latitude });

    expect((await call(a, 'POST', '/api/location/heartbeat', NEAR)).status).toBe(200);
    expect(await nearby(b)).toContain(a.userId);
    expect(await reach(a)).toMatchObject({ scope: 'everyone', openToStrangers: true });
  });
});
