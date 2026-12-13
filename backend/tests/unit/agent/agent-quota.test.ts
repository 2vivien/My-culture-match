/** Revue #345–350 (m1) — quotas journaliers des surfaces payantes de l'agent. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const store = new Map<string, number>();
  return {
    store,
    env: { AGENT_ONBOARDING_DAILY_LIMIT: 2, AGENT_MESSAGING_DAILY_LIMIT: 0, AGENT_TTS_DAILY_LIMIT: 1 },
    redis: {
      incr: vi.fn(async (k: string) => { const v = (store.get(k) ?? 0) + 1; store.set(k, v); return v; }),
      decr: vi.fn(async (k: string) => { const v = (store.get(k) ?? 0) - 1; store.set(k, v); return v; }),
      expire: vi.fn(async () => 1),
    },
  };
});
vi.mock('../../../src/config/env', () => ({ env: h.env }));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
const { consumeAgentQuota } = await import('../../../src/modules/agent/agent.quota');

describe('consumeAgentQuota', () => {
  beforeEach(() => { h.store.clear(); vi.clearAllMocks(); });

  it('refuse au-delà de la limite avec un code par surface, sans compter le refus', async () => {
    await consumeAgentQuota('onboarding', 'u1');
    await consumeAgentQuota('onboarding', 'u1');
    await expect(consumeAgentQuota('onboarding', 'u1')).rejects.toMatchObject({ status: 429, code: 'AGENT_ONBOARDING_QUOTA_EXCEEDED' });
    expect([...h.store.values()]).toEqual([2]);
  });

  it('rend l’unité une seule fois, et 0 vaut illimité sans accès Redis', async () => {
    const refund = await consumeAgentQuota('tts', 'u1');
    await refund(); await refund();
    await expect(consumeAgentQuota('tts', 'u1')).resolves.toBeTypeOf('function');
    h.redis.incr.mockClear();
    await consumeAgentQuota('messaging', 'u1');
    expect(h.redis.incr).not.toHaveBeenCalled();
  });
});
