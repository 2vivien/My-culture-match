import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const zset = new Map<string, number>();
  return {
    zset,
    redis: {
      zremrangebyscore: vi.fn(async () => 0),
      zadd: vi.fn(async (_k: string, score: number, member: string) => { zset.set(member, score); return 1; }),
      expire: vi.fn(async () => 1),
      zcard: vi.fn(async () => zset.size),
      zrem: vi.fn(async (_k: string, member: string) => (zset.delete(member) ? 1 : 0)),
    },
  };
});
vi.mock('../../../src/config/env', () => ({ env: { LOVE_DAILY_SEARCH_LIMIT: 3, LOVE_SEARCH_WINDOW_DAYS: 7, LOVE_CONVERSATION_LLM_LIMIT: 12, LOVE_DAILY_REQUEST_LIMIT: 30 } }));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
import { consumeLoveSearchQuotaRefundable } from '../../../src/modules/love/love.quota.service';

beforeEach(() => { vi.clearAllMocks(); h.zset.clear(); });

describe('#345 : quota search remboursable', () => {
  it('consomme une unité puis la rend exactement', async () => {
    h.zset.set('autre-recherche', 1);
    const { state, refund } = await consumeLoveSearchQuotaRefundable('u1');
    expect(state.used).toBe(2);
    await refund();
    expect([...h.zset.keys()]).toEqual(['autre-recherche']);
  });

  it('au-delà de la limite : 429', async () => {
    ['a', 'b', 'c'].forEach((m, i) => h.zset.set(m, i));
    await expect(consumeLoveSearchQuotaRefundable('u1')).rejects.toMatchObject({ status: 429 });
  });
});
