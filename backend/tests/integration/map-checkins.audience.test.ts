import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import type { CheckinDto } from '../../src/modules/location/map-checkins.policy';
import { befriend, call, makeUser, mine, publish, SNAPPED, SUBMITTED, visible } from './map-checkins.helpers';

const DTO_FIELDS = ['userId', 'name', 'username', 'avatar', 'note', 'latitude', 'longitude', 'expiresAt', 'updatedAt', 'visibility'].sort();

beforeAll(async () => { await redis.flushall(); });
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
});

describe('Maps checkins — audience et gates', () => {
  it('visible par ami mutuel, absent pour un non-mutuel, DTO minimal et coords arrondies', async () => {
    const [owner, friend, stranger] = await Promise.all([makeUser('cow'), makeUser('cwf'), makeUser('cws')]);
    await befriend(owner, friend);
    const res = await publish(owner, { note: 'Café', visibility: 'mutual_friends' });
    expect(res.status).toBe(201);
    const dto = await res.json() as CheckinDto;
    expect(dto).toMatchObject({ userId: owner.id, name: owner.name, note: 'Café', visibility: 'mutual_friends' });
    expect(dto.latitude).toBeCloseTo(SNAPPED.latitude, 10);
    expect(dto.latitude).not.toBe(SUBMITTED.latitude);
    expect(Object.keys(dto).sort()).toEqual(DTO_FIELDS);
    const seen = (await visible(friend)).find((c) => c.userId === owner.id);
    expect(seen).toMatchObject({ note: 'Café', latitude: SNAPPED.latitude, visibility: null });
    expect((await visible(stranger)).some((c) => c.userId === owner.id)).toBe(false);
  });

  it('close_friends : absent hors liste, présent dans la liste, retiré immédiatement', async () => {
    const [owner, friend] = await Promise.all([makeUser('cfw'), makeUser('cfv')]);
    await befriend(owner, friend);
    expect((await publish(owner, { visibility: 'close_friends' })).status).toBe(201);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(false);
    expect((await call(owner.token, 'PUT', '/api/location/audience', { mode: 'selected', userIds: [friend.id] })).status).toBe(200);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(true);
    expect((await call(owner.token, 'PUT', '/api/location/audience', { mode: 'selected', userIds: [] })).status).toBe(200);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(false);
  });

  it('unfollow et blocage dans un sens retirent l’accès immédiatement', async () => {
    const [owner, friend] = await Promise.all([makeUser('ufw'), makeUser('ufv')]);
    await befriend(owner, friend);
    expect((await publish(owner)).status).toBe(201);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(true);
    expect((await call(friend.token, 'DELETE', `/api/users/${owner.id}/follow`)).status).toBe(200);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(false);
    await befriend(owner, friend);
    expect((await call(owner.token, 'POST', `/api/safety/users/${friend.id}/block`)).status).toBe(201);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(false);
  });

  it('none : invisible pour autrui, visible pour soi en /me et en zone', async () => {
    const [owner, friend] = await Promise.all([makeUser('now'), makeUser('nvw')]);
    await befriend(owner, friend);
    expect((await publish(owner, { visibility: 'none', note: 'privé' })).status).toBe(201);
    expect((await visible(friend)).some((c) => c.userId === owner.id)).toBe(false);
    expect(await mine(owner)).toMatchObject({ visibility: 'none', note: 'privé' });
    expect((await visible(owner)).find((c) => c.userId === owner.id)).toMatchObject({ visibility: 'none' });
  });
});
