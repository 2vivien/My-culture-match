import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  redis: { get: vi.fn(), set: vi.fn(), del: vi.fn(), sadd: vi.fn(), smembers: vi.fn(), expire: vi.fn() },
  rank: vi.fn(),
}));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/modules/follows/follow-suggestion.service', () => ({ getRankedFollowSuggestions: h.rank }));

import {
  getCachedFollowSuggestions, invalidateFollowSuggestionsCache, suggestionCacheKey, warmFollowSuggestionsCache,
} from '../../../src/modules/follows/follow-suggestion.cache';

beforeEach(() => {
  vi.resetAllMocks();
  h.rank.mockResolvedValue({ suggestions: [{ id: 'u1', score: 0.5 }] });
  h.redis.get.mockResolvedValue(null);
  h.redis.smembers.mockResolvedValue([]);
});

describe('follow suggestion cache', () => {
  it('calcule sur miss et met en cache 15 minutes', async () => {
    await expect(getCachedFollowSuggestions('me')).resolves.toEqual({ suggestions: [{ id: 'u1', score: 0.5 }] });
    expect(h.rank).toHaveBeenCalledWith('me');
    expect(h.redis.set).toHaveBeenCalledWith(
      'follows:suggestions:v2:me', JSON.stringify({ suggestions: [{ id: 'u1', score: 0.5 }] }), 'EX', 900,
    );
  });

  it('réutilise la valeur en cache sans recalculer', async () => {
    h.redis.get.mockResolvedValue(JSON.stringify({ suggestions: [] }));
    await expect(getCachedFollowSuggestions('me')).resolves.toEqual({ suggestions: [] });
    expect(h.rank).not.toHaveBeenCalled();
    expect(h.redis.set).not.toHaveBeenCalled();
  });

  it('préchauffe avec un TTL de 24 heures', async () => {
    await expect(warmFollowSuggestionsCache('me')).resolves.toBe(1);
    expect(h.redis.set).toHaveBeenCalledWith(
      suggestionCacheKey('me'), JSON.stringify({ suggestions: [{ id: 'u1', score: 0.5 }] }), 'EX', 86400,
    );
    expect(h.redis.expire).toHaveBeenCalledWith('follows:suggestions:v2:by-user:u1', 86400);
  });

  it('indexe les candidats pour retrouver les viewers', async () => {
    await getCachedFollowSuggestions('viewer');
    expect(h.redis.sadd).toHaveBeenCalledWith('follows:suggestions:v2:by-user:u1', 'viewer');
    expect(h.redis.expire).toHaveBeenCalledWith('follows:suggestions:v2:by-user:u1', 900);
    h.redis.smembers.mockResolvedValueOnce(['viewer']);
    await invalidateFollowSuggestionsCache(['u1']);
    expect(h.redis.smembers).toHaveBeenCalledWith('follows:suggestions:v2:by-user:u1');
    expect(h.redis.del).toHaveBeenCalledWith(
      'follows:suggestions:v2:u1', 'follows:suggestions:v2:viewer', 'follows:suggestions:v2:by-user:u1',
    );
  });

  it('invalide les clés dédupliquées et ne fait rien sans identifiant', async () => {
    await invalidateFollowSuggestionsCache(['me', 'other', 'me']);
    expect(h.redis.del).toHaveBeenCalledWith(
      'follows:suggestions:v2:me', 'follows:suggestions:v2:other',
      'follows:suggestions:v2:by-user:me', 'follows:suggestions:v2:by-user:other',
    );
    h.redis.del.mockClear();
    await invalidateFollowSuggestionsCache([]);
    expect(h.redis.del).not.toHaveBeenCalled();
  });
});
