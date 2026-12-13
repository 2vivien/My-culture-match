import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { createSession } from '../../src/modules/auth/session.service';
import { locationSettingsCacheKey } from '../../src/modules/location/location.sharing';
import { suggestionCacheKey } from '../../src/modules/follows/follow-suggestion.cache';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();
const tag = `sh${Date.now()}${Math.floor(Math.random() * 100000)}`;
const patch = (token: string, path: string, body: unknown) =>
  testRequest(app, path, { method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
const state = async (id: string) => {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, id));
  return { enabled: u!.locationSharingEnabled, lat: u!.latitude, lon: u!.longitude, updatedAt: u!.locationUpdatedAt };
};
let id: string, token: string;
const poisonCaches = async () => Promise.all([
  redis.set(`user:${id}`, 'x'), redis.set(locationSettingsCacheKey(id), 'x'), redis.set(suggestionCacheKey(id), 'x'),
]);
// Le cache de réglages est volontairement réchauffé avec l'état frais par la relecture ; les deux autres sont purgés.
const cachesInvalidated = async () => {
  const [profile, settings, suggestions] = await Promise.all([
    redis.get(`user:${id}`), redis.get(locationSettingsCacheKey(id)), redis.get(suggestionCacheKey(id)),
  ]);
  return profile === null && settings !== 'x' && suggestions === null;
};
beforeAll(async () => {
  await redis.flushall();
  const [u] = await db.insert(schema.users).values({ email: `${tag}@example.com`, name: tag, username: tag }).returning({ id: schema.users.id });
  id = u!.id;
  const session = await createSession(id);
  token = session;
}, 120_000);
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
}, 120_000);

describe('activation du partage — un seul chemin transactionnel', () => {
  it('users/me/location active avec coordonnées ; settings coupe et invalide tous les caches', async () => {
    expect((await patch(token, '/api/users/me/location', { latitude: 6.37, longitude: 2.39, enabled: true, consent: true })).status).toBe(200);
    expect((await state(id)).updatedAt).not.toBeNull();
    await poisonCaches();
    expect((await patch(token, '/api/location/settings', { sharingEnabled: false })).status).toBe(200);
    expect(await state(id)).toMatchObject({ enabled: false, lat: null, lon: null, updatedAt: null });
    expect(await cachesInvalidated()).toBe(true);
  }, 60_000);

  it('réactiver via settings sans coordonnées NE rafraîchit PAS locationUpdatedAt', async () => {
    expect((await patch(token, '/api/location/settings', { sharingEnabled: true, consent: true })).status).toBe(200);
    expect(await state(id)).toMatchObject({ enabled: true, lat: null, lon: null, updatedAt: null });
  }, 60_000);

  it('users/me/location désactive et invalide aussi les caches', async () => {
    expect((await patch(token, '/api/users/me/location', { latitude: 6.37, longitude: 2.39 })).status).toBe(200);
    expect((await state(id)).updatedAt).not.toBeNull();
    await poisonCaches();
    expect((await patch(token, '/api/users/me/location', { enabled: false })).status).toBe(200);
    expect(await state(id)).toMatchObject({ enabled: false, lat: null, lon: null, updatedAt: null });
    expect(await cachesInvalidated()).toBe(true);
  }, 60_000);
});
