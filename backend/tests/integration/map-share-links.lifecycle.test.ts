import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
import { eq } from 'drizzle-orm';
import { db, schema } from '../../src/infrastructure/database';
import { mapShareLinks } from '../../src/modules/location/location.schema';
import { call, create, expectSecurityHeaders, makeUser, read, resetPublicRateLimit, rowFor } from './map-share-links.helpers';

beforeEach(resetPublicRateLimit);

describe('Maps liens privés — refus uniforme et révocation', () => {
  it('404 strictement identique : inconnu, expiré, révoqué', async () => {
    const owner = await makeUser('shl');
    const expired = await (await create(owner)).json() as { id: string; token: string };
    const revoked = await (await create(owner)).json() as { id: string; token: string };
    await db.update(mapShareLinks).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(mapShareLinks.id, expired.id));
    expect((await call(owner.token, 'DELETE', `/api/map/share-links/${revoked.id}`)).status).toBe(200);
    const responses = await Promise.all([read(`inconnu-${Date.now()}`), read(expired.token), read(revoked.token)]);
    const bodies = await Promise.all(responses.map((r) => r.json()));
    expect(responses.map((r) => r.status)).toEqual([404, 404, 404]);
    expect(bodies[0]).toEqual(bodies[1]);
    expect(bodies[1]).toEqual(bodies[2]);
    responses.forEach(expectSecurityHeaders);
  });

  it('révocation : non-propriétaire 404 sans effet, propriétaire immédiat, re-DELETE idempotent', async () => {
    const [owner, other] = await Promise.all([makeUser('sho'), makeUser('shr')]);
    const created = await (await create(owner)).json() as { id: string; token: string };
    const denied = await call(other.token, 'DELETE', `/api/map/share-links/${created.id}`);
    expect(denied.status).toBe(404);
    expect((await read(created.token)).status).toBe(200);
    expect((await rowFor(created.id))?.revokedAt).toBeNull();
    expect((await call(owner.token, 'DELETE', `/api/map/share-links/${created.id}`)).status).toBe(200);
    expect((await call(owner.token, 'DELETE', `/api/map/share-links/${created.id}`)).status).toBe(200);
    const blocked = await read(created.token);
    expect(blocked.status).toBe(404);
    expectSecurityHeaders(blocked);
    expect((await rowFor(created.id))?.revokedAt).not.toBeNull();
  });

  it('suppression du propriétaire : cascade rend le lien inaccessible', async () => {
    const owner = await makeUser('shd');
    const created = await (await create(owner)).json() as { id: string; token: string };
    expect((await read(created.token)).status).toBe(200);
    await db.delete(schema.users).where(eq(schema.users.id, owner.id));
    expect(await rowFor(created.id)).toBeUndefined();
    const res = await read(created.token);
    expect(res.status).toBe(404);
    expectSecurityHeaders(res);
  });
});
