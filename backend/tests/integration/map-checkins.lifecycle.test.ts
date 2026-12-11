import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { eq } from 'drizzle-orm';
import { redis } from '../../src/infrastructure/redis';
import { db } from '../../src/infrastructure/database';
import { mapCheckins } from '../../src/modules/location/location.schema';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import type { CheckinDto } from '../../src/modules/location/map-checkins.policy';
import { befriend, call, FAR, makeUser, mine, MOVED, publish, SNAPPED, visible, zone } from './map-checkins.helpers';

beforeAll(async () => { await redis.flushall(); });
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
});

describe('Maps checkins — cycle de vie', () => {
  it('expiration : absent en API et /me dès expires_at passé, sans attendre la purge', async () => {
    const [owner, friend] = await Promise.all([makeUser('exp'), makeUser('exv')]);
    await befriend(owner, friend);
    expect((await publish(owner)).status).toBe(201);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(true);
    await db.update(mapCheckins).set({ expiresAt: new Date(Date.now() - 60_000) }).where(eq(mapCheckins.userId, owner.id));
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(false);
    expect((await visible(owner)).some((c) => c.userId === owner.id)).toBe(false);
    expect(await mine(owner)).toBeNull();
  });

  it('replacement : 2e POST déplace, renouvelle 24 h et remplace le message', async () => {
    const [owner, friend] = await Promise.all([makeUser('rep'), makeUser('rev')]);
    await befriend(owner, friend);
    const first = await (await publish(owner, { note: 'A' })).json() as CheckinDto;
    const res = await publish(owner, { ...MOVED, note: 'B' });
    expect(res.status).toBe(201);
    const second = await res.json() as CheckinDto;
    expect(second.note).toBe('B');
    expect(second.latitude).not.toBeCloseTo(first.latitude, 3);
    expect(Date.parse(second.expiresAt)).toBeGreaterThanOrEqual(Date.parse(first.expiresAt));
    expect(await mine(owner)).toMatchObject({ note: 'B', latitude: second.latitude });
    expect((await visible(friend)).find((c) => c.userId === owner.id)?.note).toBe('B');
    const rows = await db.select({ id: mapCheckins.userId }).from(mapCheckins).where(eq(mapCheckins.userId, owner.id));
    expect(rows).toHaveLength(1);
  });

  it('suppression idempotente : retourne deleted puis absent pour tous', async () => {
    const [owner, friend] = await Promise.all([makeUser('del'), makeUser('dev')]);
    await befriend(owner, friend);
    expect((await publish(owner)).status).toBe(201);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(true);
    const del = await call(owner.token, 'DELETE', '/api/location/checkins/me');
    expect(del.status).toBe(200);
    expect(await del.json()).toEqual({ deleted: true });
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(false);
    const again = await call(owner.token, 'DELETE', '/api/location/checkins/me');
    expect(await again.json()).toEqual({ deleted: false });
  });

  it('bounding box : hors rayon absent, rayon non borné rejeté', async () => {
    const [owner, friend] = await Promise.all([makeUser('bbx'), makeUser('bbv')]);
    await befriend(owner, friend);
    expect((await publish(owner)).status).toBe(201);
    expect((await visible(friend, FAR, 1)).some((c) => c.userId === owner.id)).toBe(false);
    expect((await visible(friend, SNAPPED, 25)).some((c) => c.userId === owner.id)).toBe(true);
    expect((await zone(friend, SNAPPED, 101)).status).toBe(400);
  });
});
