import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { createSession } from '../../src/modules/auth/session.service';
import { userLocationSettings } from '../../src/modules/location/location.schema';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();
const uniq = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
const CENTER = { lat: 6.37, lon: 2.39 };
interface Opts { lat?: number; lon?: number; visibility?: string; ghost?: boolean; expiresAt?: Date }
async function user(prefix: string, opts: Opts = {}) {
  const tag = `${prefix}${uniq()}`;
  const [u] = await db.insert(schema.users).values({
    email: `${tag}@example.com`, name: tag, username: tag, profileCompleted: true,
    latitude: opts.lat ?? null, longitude: opts.lon ?? null,
    locationSharingEnabled: opts.lat !== undefined, locationUpdatedAt: new Date(), residenceCountry: 'Bénin',
  }).returning({ id: schema.users.id });
  await db.insert(userLocationSettings).values({ userId: u!.id, visibility: opts.visibility ?? 'everyone', ghostMode: opts.ghost ?? false, expiresAt: opts.expiresAt ?? null });
  return { id: u!.id, token: await createSession(u!.id) };
}
const nearby = async (token: string, query = '') => {
  const res = await testRequest(app, `/api/location/nearby${query}`, { headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status, body: await res.json() as { people: Array<{ id: string; distanceKm: number | null }> } };
};
let viewer: Awaited<ReturnType<typeof user>>, near: string, far: string, blocked: string, ghost: string, nobody: string, expired: string;
beforeAll(async () => {
  await redis.flushall();
  viewer = await user('exv');
  near = (await user('exn', CENTER)).id;
  far = (await user('exf', { lat: 7.1, lon: 2.39 })).id;
  blocked = (await user('exb', CENTER)).id;
  ghost = (await user('exg', { ...CENTER, ghost: true })).id;
  nobody = (await user('exx', { ...CENTER, visibility: 'nobody' })).id;
  expired = (await user('exe', { ...CENTER, expiresAt: new Date(Date.now() - 60_000) })).id;
  await db.insert(schema.blocks).values({ blockerId: viewer.id, blockedId: blocked });
}, 120_000);
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
}, 120_000);

describe('GET /api/location/nearby — centre d’exploration', () => {
  const query = `?lat=${CENTER.lat}&lon=${CENTER.lon}`;
  it('centre la recherche sur la zone demandée, toutes les gates restant appliquées', async () => {
    const res = await nearby(viewer.token, query);
    expect(res.status).toBe(200);
    const ids = res.body.people.map((p) => p.id);
    expect(ids).toContain(near);
    for (const id of [far, blocked, ghost, nobody, expired, viewer.id]) expect(ids).not.toContain(id);
  }, 60_000);

  it('sans centre, un lecteur sans partage ne voit rien ; l’exploration n’écrit rien en base', async () => {
    expect((await nearby(viewer.token)).body.people).toEqual([]);
    const [row] = await db.select().from(schema.users).where(eq(schema.users.id, viewer.id));
    expect(row!.latitude).toBeNull();
    expect(row!.locationSharingEnabled).toBe(false);
    expect(row!.residenceCountry).toBe('Bénin');
  }, 60_000);

  it('rejette des coordonnées invalides ou incomplètes avec un 400 explicite', async () => {
    for (const q of ['?lat=91&lon=0', '?lat=6.37&lon=181', '?lat=abc&lon=2', '?lat=NaN&lon=2', '?lat=&lon=2', '?lat=6.37', '?lon=2', `${query}&extra=1`]) {
      const res = await nearby(viewer.token, q);
      expect(res.status).toBe(400);
    }
  }, 60_000);

  it('ne renvoie qu’une distance en paliers grossiers', async () => {
    const found = (await nearby(viewer.token, query)).body.people.find((p) => p.id === near);
    expect(found?.distanceKm).not.toBeNull();
    expect(Number.isInteger(found!.distanceKm)).toBe(true);
    expect(found!.distanceKm! % 5 === 0 || found!.distanceKm! < 10).toBe(true);
  }, 60_000);
});
