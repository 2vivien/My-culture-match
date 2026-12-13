import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getSession, redisGet } = vi.hoisted(() => ({ getSession: vi.fn(), redisGet: vi.fn() }));

vi.mock('../../../src/modules/auth/auth.service', () => ({ getSession }));
vi.mock('../../../src/modules/auth/session.service', () => ({ SESSION_COOKIE: 'mcm_session' }));
vi.mock('hono/cookie', () => ({ getCookie: () => undefined }));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: { get: redisGet, set: vi.fn(), del: vi.fn() } }));
vi.mock('../../../src/infrastructure/database', () => ({ db: {}, schema: { users: { id: 'id', role: 'role' } } }));

import { requireAuth } from '../../../src/modules/auth/require-auth';
import { requireAdmin } from '../../../src/modules/auth/require-admin';

function fakeContext(seed: Record<string, unknown> = {}) {
  const store: Record<string, unknown> = { ...seed };
  return {
    store,
    req: { header: () => 'Bearer token-test' },
    get: (key: string) => store[key],
    set: (key: string, value: unknown) => {
      store[key] = value;
    },
  };
}

const validSession = {
  user: { id: 'u1', email: 'a@b.c', role: 'admin', bannedAt: null },
  token: 'token-test',
};

beforeEach(() => {
  vi.clearAllMocks();
  redisGet.mockRejectedValue(new Error('getRole ne doit pas être appelé'));
});

describe('requireAuth — authentification vérifiée réutilisée dans la requête', () => {
  it('ne relit la session qu’une fois sur deux passages successifs', async () => {
    getSession.mockResolvedValue(validSession);
    const c = fakeContext();
    const next = vi.fn(async () => undefined);

    await requireAuth(c as never, next as never);
    await requireAuth(c as never, next as never);

    expect(getSession).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(2);
    expect(c.store.auth).toMatchObject({ userId: 'u1', role: 'admin' });
  });

  it('refuse toujours un compte banni au premier passage', async () => {
    getSession.mockResolvedValue({
      user: { ...validSession.user, role: 'user', bannedAt: new Date() },
      token: 'token-test',
    });
    const c = fakeContext();
    const next = vi.fn(async () => undefined);

    await expect(requireAuth(c as never, next as never)).rejects.toMatchObject({ code: 'ACCOUNT_BANNED' });
    expect(next).not.toHaveBeenCalled();
  });

  it('refuse une session invalide sans poser de contexte', async () => {
    getSession.mockResolvedValue(null);
    const c = fakeContext();
    const next = vi.fn(async () => undefined);

    await expect(requireAuth(c as never, next as never)).rejects.toBeTruthy();
    expect(c.store.auth).toBeUndefined();
  });
});

describe('requireAdmin — rôle réutilisé depuis le contexte vérifié', () => {
  it('laisse passer un admin sans relire la base', async () => {
    const c = fakeContext({ auth: { userId: 'u1', email: 'a@b.c', role: 'admin' } });
    const next = vi.fn(async () => undefined);

    await requireAdmin(c as never, next as never);

    expect(next).toHaveBeenCalledTimes(1);
    expect(c.store.role).toBe('admin');
    expect(redisGet).not.toHaveBeenCalled();
  });

  it('refuse un non-admin connu du contexte sans relire la base', async () => {
    const c = fakeContext({ auth: { userId: 'u1', email: 'a@b.c', role: 'user' } });
    const next = vi.fn(async () => undefined);

    await expect(requireAdmin(c as never, next as never)).rejects.toMatchObject({ code: 'ADMIN_REQUIRED' });
    expect(redisGet).not.toHaveBeenCalled();
  });
});
