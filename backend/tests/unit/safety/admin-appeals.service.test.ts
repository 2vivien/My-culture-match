import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = { method: string; args: unknown[] };

/** Chaîne drizzle factice : chaque méthode renvoie la chaîne, `await` résout `result`. */
function chain(result: unknown) {
  const calls: Call[] = [];
  const proxy: unknown = new Proxy({}, {
    get(_t, prop: string) {
      if (prop === 'then') return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result).then(res, rej);
      if (prop === 'calls') return calls;
      return (...args: unknown[]) => { calls.push({ method: prop, args }); return proxy; };
    },
  });
  return proxy as { calls: Call[] };
}

const h = vi.hoisted(() => ({ select: vi.fn(), update: vi.fn() }));
vi.mock('../../../src/infrastructure/database', () => {
  const table = (name: string, cols: string[]) => Object.fromEntries(cols.map((c) => [c, `${name}.${c}`]));
  return {
    db: { select: h.select, update: h.update },
    schema: {
      moderationAppeals: table('moderationAppeals', [
        'id', 'userId', 'moderationActionId', 'reason', 'status', 'reviewerId', 'resolution', 'createdAt', 'resolvedAt',
      ]),
    },
  };
});

import { listAdminAppeals, resolveAdminAppeal } from '../../../src/modules/safety/admin-appeals.service';

beforeEach(() => vi.clearAllMocks());

describe('listAdminAppeals', () => {
  it('renvoie une page bornée avec un curseur et des dates ISO', async () => {
    const t1 = new Date('2026-01-01T00:00:00Z');
    const t2 = new Date('2026-01-02T00:00:00Z');
    const sel = chain([
      { id: 'ap1', status: 'open', createdAt: t1, resolvedAt: null },
      { id: 'ap2', status: 'upheld', createdAt: t2, resolvedAt: t2 },
    ]);
    h.select.mockReturnValue(sel);
    const result = await listAdminAppeals({ limit: 1 });
    expect(result.nextCursor).toBe(t1.toISOString());
    expect(result.appeals).toEqual([{ id: 'ap1', status: 'open', createdAt: t1.toISOString(), resolvedAt: null }]);
    expect(sel.calls.find((c) => c.method === 'limit')?.args).toEqual([2]);
  });

  it('filtre par statut et sans curseur quand aucun n est fourni', async () => {
    const sel = chain([]);
    h.select.mockReturnValue(sel);
    await expect(listAdminAppeals({ status: 'open' })).resolves.toEqual({ appeals: [], nextCursor: null });
    expect(sel.calls.filter((c) => c.method === 'where')).toHaveLength(1);
  });
});

describe('resolveAdminAppeal', () => {
  it('renvoie 404 pour un appel introuvable', async () => {
    h.select.mockReturnValue(chain([]));
    await expect(resolveAdminAppeal('ghost', 'admin1', 'upheld')).rejects.toMatchObject({ status: 404, code: 'APPEAL_NOT_FOUND' });
    expect(h.update).not.toHaveBeenCalled();
  });

  it('refuse une transition depuis un statut terminal sans écrire en base', async () => {
    h.select.mockReturnValue(chain([{ id: 'ap1', status: 'overturned' }]));
    await expect(resolveAdminAppeal('ap1', 'admin1', 'upheld')).rejects.toMatchObject({ status: 409, code: 'APPEAL_ALREADY_RESOLVED' });
    expect(h.update).not.toHaveBeenCalled();
  });

  it('écrit decision, reviewer, motif et horodatage sur l appel uniquement', async () => {
    h.select.mockReturnValue(chain([{ id: 'ap1', status: 'open' }]));
    const upd = chain([{ id: 'ap1', status: 'overturned', resolution: 'preuve fournie' }]);
    h.update.mockReturnValue(upd);
    await expect(resolveAdminAppeal('ap1', 'admin1', 'overturned', 'preuve fournie')).resolves.toEqual({
      id: 'ap1', status: 'overturned', resolution: 'preuve fournie',
    });
    const set = upd.calls.find((c) => c.method === 'set')?.args[0] as Record<string, unknown>;
    expect(set).toMatchObject({ status: 'overturned', reviewerId: 'admin1', resolution: 'preuve fournie' });
    expect(set.resolvedAt).toBeInstanceOf(Date);
    expect(h.update).toHaveBeenCalledTimes(1);
  });
});
