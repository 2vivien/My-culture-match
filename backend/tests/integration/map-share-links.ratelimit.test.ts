import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
import { redis } from '../../src/infrastructure/redis';
import { logger } from '../../src/middleware/logger';
import { call, create, expectSecurityHeaders, makeUser, read } from './map-share-links.helpers';

describe('Maps liens privés — limitation de débit', () => {
  it('création : 10/h/utilisateur, 429 au-delà (bucket Redis du repo)', async () => {
    const owner = await makeUser('shz');
    await redis.set(`rl:map-share:create:${owner.id}`, '10', 'EX', 3600);
    const res = await create(owner);
    expect(res.status).toBe(429);
    expect((await res.json() as { error: { code: string } }).error.code).toBe('SHARE_LINK_RATE_LIMITED');
  });

  it('consultation publique : 60/min/IP, 429 avec headers de sécurité', async () => {
    const owner = await makeUser('shy');
    const created = await (await create(owner)).json() as { token: string };
    expect((await read(created.token)).status).toBe(200);
    await redis.set('rl:map-share:read:unknown', '60', 'EX', 60);
    const blocked = await read(created.token);
    expect(blocked.status).toBe(429);
    expectSecurityHeaders(blocked);
    expect((await call(owner.token, 'GET', '/api/map/share-links')).status).toBe(200);
    await redis.del('rl:map-share:read:unknown');
  });

  it('logs : le token brut n’apparaît dans aucun log applicatif', async () => {
    const spy = vi.spyOn(logger, 'info');
    try {
      const owner = await makeUser('shlog');
      const created = await (await create(owner)).json() as { token: string };
      expect((await read(created.token)).status).toBe(200);
      expect(spy.mock.calls.length).toBeGreaterThan(0);
      expect(JSON.stringify(spy.mock.calls)).not.toContain(created.token);
    } finally {
      spy.mockRestore();
    }
  });
});
