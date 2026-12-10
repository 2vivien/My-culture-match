import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../src/shared/utils/AppError';

const h = vi.hoisted(() => ({ select: vi.fn(), get: vi.fn(), set: vi.fn() }));

vi.mock('../../../src/infrastructure/database', () => {
  const table = (name: string, cols: string[]) => Object.fromEntries(cols.map((c) => [c, `${name}.${c}`]));
  return { db: { select: h.select }, schema: { users: table('users', ['id', 'role']) } };
});
vi.mock('../../../src/infrastructure/redis', () => ({ redis: { get: h.get, set: h.set, del: vi.fn() } }));

import { requireAdmin } from '../../../src/modules/auth/require-admin';

function chain(result: unknown) {
  const proxy: unknown = new Proxy({}, {
    get(_t, prop: string) {
      if (prop === 'then') return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result).then(res, rej);
      return () => proxy;
    },
  });
  return proxy;
}

/** La garde existante est appliquée à /api/admin/* : on la monte devant un handler équivalent. */
function appUnderGuard() {
  const app = new Hono();
  app.use('*', async (c, next) => { c.set('auth', { userId: 'u1', email: 'admin@example.test' }); await next(); });
  app.use('*', requireAdmin);
  app.get('/api/admin/appeals', (c) => c.json({ ok: true }));
  app.onError((err, c) => c.json(
    { error: { code: (err as AppError).code, message: err.message } },
    (err instanceof AppError ? err.status : 500) as 400 | 401 | 403 | 404 | 409 | 500,
  ));
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.get.mockResolvedValue(null);
});

describe('garde admin des routes /api/admin/appeals', () => {
  it.each(['user', 'moderator'])('refuse le role %s avec 403 ADMIN_REQUIRED', async (role) => {
    h.select.mockReturnValue(chain([{ role }]));
    const res = await appUnderGuard().request('/api/admin/appeals');
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: 'ADMIN_REQUIRED' } });
  });

  it.each(['admin', 'superadmin'])('laisse passer le role %s', async (role) => {
    h.select.mockReturnValue(chain([{ role }]));
    const res = await appUnderGuard().request('/api/admin/appeals');
    expect(res.status).toBe(200);
  });
});
