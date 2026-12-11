import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
import { eq } from 'drizzle-orm';
import { db } from '../../src/infrastructure/database';
import { mapShareLinks } from '../../src/modules/location/location.schema';
import { cleanupExpiredMapShareLinks } from '../../src/modules/location/map-share-links.purge';
import { call, create, expectSecurityHeaders, hash, makeUser, POINT, read, resetPublicRateLimit, rowFor } from './map-share-links.helpers';

beforeEach(resetPublicRateLimit);

describe('Maps liens privés — création et consultation publique', () => {
  it('création → consultation sans session : DTO minimal, hash seul en base', async () => {
    const owner = await makeUser('shc');
    const before = Date.now();
    const res = await create(owner, { note: '  Devant le café  ' });
    expect(res.status).toBe(201);
    const created = await res.json() as { id: string; token: string; expiresAt: string };
    expect(created.token.length).toBeGreaterThanOrEqual(43); // 32 octets en base64url
    const row = await rowFor(created.id);
    expect(row?.tokenHash).toBe(hash(created.token));
    expect(row?.tokenHash).not.toBe(created.token);
    expect(row?.latitude).toBe(POINT.latitude); // point exact, aucun snap
    expect(row?.longitude).toBe(POINT.longitude);

    const pub = await read(created.token);
    expect(pub.status).toBe(200);
    expectSecurityHeaders(pub);
    const dto = await pub.json() as Record<string, unknown>;
    expect(Object.keys(dto).sort()).toEqual(['expiresAt', 'latitude', 'longitude', 'note', 'owner']);
    expect(dto).toEqual({
      owner: { displayName: owner.name, avatar: `${owner.name}.png` },
      note: 'Devant le café', latitude: POINT.latitude, longitude: POINT.longitude,
      expiresAt: created.expiresAt,
    });
    const raw = JSON.stringify(dto);
    expect(raw).not.toContain(`${owner.name}@example.com`);
    expect(raw).not.toContain('username');
    expect(raw).not.toContain(created.token);

    const listRes = await call(owner.token, 'GET', '/api/map/share-links');
    const list = await listRes.json() as Array<Record<string, unknown>>;
    expect(list).toHaveLength(1);
    expect(Object.keys(list[0]!).sort()).toEqual(['createdAt', 'expiresAt', 'id', 'note', 'revokedAt']);
    expect(JSON.stringify(list)).not.toContain(created.token);
    expect(JSON.stringify(list)).not.toContain('latitude');
    expect(Date.parse(created.expiresAt) - before).toBeGreaterThanOrEqual(119 * 60_000);
    expect(Date.parse(created.expiresAt) - before).toBeLessThanOrEqual(121 * 60_000);
  });

  it('bornes serveur : 14/1441 rejetés, 15/1440 acceptés, note et coords strictes', async () => {
    const owner = await makeUser('shv');
    expect((await create(owner, { durationMinutes: 14 })).status).toBe(400);
    expect((await create(owner, { durationMinutes: 1441 })).status).toBe(400);
    expect((await create(owner, { durationMinutes: 1.5 })).status).toBe(400);
    expect((await create(owner, { note: 'x'.repeat(61) })).status).toBe(400);
    expect((await create(owner, { latitude: 91 })).status).toBe(400);
    expect((await create(owner, { longitude: -181 })).status).toBe(400);
    expect((await create(owner, { expiresAt: new Date().toISOString() })).status).toBe(400);
    for (const minutes of [15, 1440]) {
      const res = await create(owner, { durationMinutes: minutes });
      expect(res.status).toBe(201);
      const t = await res.json() as { token: string };
      expect((await read(t.token)).status).toBe(200);
    }
  });

  it('purge bornée : seules les lignes expirées disparaissent', async () => {
    const owner = await makeUser('shp');
    const expired = await (await create(owner)).json() as { id: string; token: string };
    const kept = await (await create(owner, { note: 'gardé' })).json() as { id: string; token: string };
    await db.update(mapShareLinks).set({ expiresAt: new Date(Date.now() - 60_000) }).where(eq(mapShareLinks.id, expired.id));
    await db.update(mapShareLinks).set({ revokedAt: new Date() }).where(eq(mapShareLinks.id, kept.id));
    expect(await cleanupExpiredMapShareLinks()).toBe(1);
    expect(await rowFor(expired.id)).toBeUndefined();
    expect(await rowFor(kept.id)).toBeDefined();
    expect((await read(expired.token)).status).toBe(404);
  });
});
