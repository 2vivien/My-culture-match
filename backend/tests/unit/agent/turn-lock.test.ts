/** Revue #345–350 (M2) — un même message ne lance qu'un tour à la fois. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    redis: {
      set: vi.fn(async (key: string, value: string, ..._args: unknown[]) => (store.has(key) ? null : (store.set(key, value), 'OK'))),
      get: vi.fn(async (key: string) => store.get(key) ?? null),
      del: vi.fn(async (key: string) => (store.delete(key) ? 1 : 0)),
    },
  };
});
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));

const { withTurnLock } = await import('../../../src/modules/agent/agent.turn');

describe('withTurnLock', () => {
  beforeEach(() => h.store.clear());

  it('refuse un second tour simultané du même message, puis le laisse repartir', async () => {
    let release!: () => void;
    const first = withTurnLock('u1', 'love', 'm1', () => new Promise<string>((r) => { release = () => r('ok'); }));
    await vi.waitFor(() => expect(h.store.size).toBe(1));
    await expect(withTurnLock('u1', 'love', 'm1', async () => 'double')).rejects.toMatchObject({ code: 'AGENT_TURN_IN_PROGRESS', status: 409 });
    release();
    await expect(first).resolves.toBe('ok');
    await expect(withTurnLock('u1', 'love', 'm1', async () => 'again')).resolves.toBe('again');
  });

  it('libère le verrou après une erreur et ne bloque pas un autre message', async () => {
    await expect(withTurnLock('u1', 'love', 'm2', async () => { throw new Error('llm'); })).rejects.toThrow('llm');
    expect(h.store.size).toBe(0);
    await expect(Promise.all([
      withTurnLock('u1', 'love', 'a', async () => 1), withTurnLock('u1', 'love', 'b', async () => 2),
    ])).resolves.toEqual([1, 2]);
  });
});
