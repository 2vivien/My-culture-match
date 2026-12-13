import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const auth = (t: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${t}` });
const json = async <T>(r: Response) => (await r.json()) as T;
const call = (t: string, method: string, path: string, body?: unknown) =>
  testRequest(app, path, { method, headers: auth(t), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
async function login(prefix: string): Promise<string> {
  const email = `${prefix}-${unique()}@example.com`;
  const headers = { 'content-type': 'application/json', 'x-forwarded-for': `10.61.${Math.floor(Math.random() * 200)}.1` };
  await testRequest(app, '/api/auth/send-otp', { method: 'POST', headers, body: JSON.stringify({ email }) });
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error('OTP introuvable');
  const code = (JSON.parse(raw) as { code: string }).code;
  const res = await testRequest(app, '/api/auth/verify-otp', { method: 'POST', headers, body: JSON.stringify({ email, code }) });
  return ((await json<{ token: string }>(res)).token);
}
let user: string;
let other: string;
let placeId: string;
const placeBody = { name: `Lieu ${unique()}`, category: 'marche' as const, latitude: 6.37, longitude: 2.43 };
beforeAll(async () => {
  await redis.flushall();
  const admin = await login('svadm');
  const author = await login('svaut');
  user = await login('svusr');
  other = await login('svoth');
  const me = await json<{ id: string }>(await testRequest(app, '/api/users/me', { headers: auth(admin) }));
  await db.update(schema.users).set({ role: 'admin' }).where(eq(schema.users.id, me.id));
  await redis.del(`role:${me.id}`);
  placeId = (await json<{ id: string }>(await call(author, 'POST', '/api/places', placeBody))).id;
  expect((await call(admin, 'POST', `/api/admin/places/${placeId}/approve`, {})).status).toBe(200);
}, 120_000);
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
}, 120_000);

describe('favoris de lieux', () => {
  it('persiste, relit le DTO complet et reste idempotent', async () => {
    expect((await call(user, 'POST', '/api/places/saved', { placeId })).status).toBe(200);
    expect((await call(user, 'POST', '/api/places/saved', { placeId })).status).toBe(200);
    const saved = await json<{ places: Array<typeof placeBody & { id: string }> }>(await call(user, 'GET', '/api/places/saved'));
    expect(saved.places).toHaveLength(1);
    expect(saved.places[0]).toMatchObject({ id: placeId, ...placeBody });
  }, 60_000);

  it('reste disponible hors de la zone chargée, et reste privé', async () => {
    const saved = await json<{ places: Array<{ id: string }> }>(await call(user, 'GET', '/api/places/saved?lat=48&lon=2'));
    expect(saved.places.map((p) => p.id)).toContain(placeId);
    expect((await json<{ places: unknown[] }>(await call(other, 'GET', '/api/places/saved'))).places).toEqual([]);
  }, 60_000);

  it('refuse un lieu inexistant ou un corps invalide', async () => {
    expect((await call(user, 'POST', '/api/places/saved', { placeId: 'missing' })).status).toBe(404);
    expect((await call(user, 'POST', '/api/places/saved', { placeId: '', extra: 1 })).status).toBe(400);
  }, 60_000);

  it('supprime de façon idempotente, sans toucher aux favoris d’autrui', async () => {
    expect((await call(other, 'DELETE', `/api/places/saved/${placeId}`)).status).toBe(200);
    expect((await call(user, 'DELETE', `/api/places/saved/${placeId}`)).status).toBe(200);
    expect((await call(user, 'DELETE', `/api/places/saved/${placeId}`)).status).toBe(200);
    expect((await json<{ places: unknown[] }>(await call(user, 'GET', '/api/places/saved'))).places).toEqual([]);
  }, 60_000);

  it('exige une authentification', async () => {
    expect((await testRequest(app, '/api/places/saved')).status).toBe(401);
  }, 60_000);
});
