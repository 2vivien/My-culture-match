import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const redis = {
    incr: vi.fn(), decr: vi.fn(), zadd: vi.fn(), mget: vi.fn(), zrange: vi.fn(),
    zrem: vi.fn(), del: vi.fn(), get: vi.fn(), eval: vi.fn(),
  };
  const returning = vi.fn(async () => [{ id: 'row' }]);
  const where = vi.fn(() => Object.assign(Promise.resolve([{ id: 'row' }]), { returning }));
  const set = vi.fn(() => ({ where }));
  const update = vi.fn(() => ({ set }));
  return { redis, where, set, update, returning };
});
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/infrastructure/database', () => ({
  db: { update: h.update },
  schema: {
    posts: { likes: 'posts.likes', comments: 'posts.comments', views: 'posts.views', saves: 'posts.saves', shares: 'posts.shares', id: 'posts.id' },
    tribes: { visitors: 'tribes.visitors', id: 'tribes.id' },
  },
}));

import {
  decrementCounter, dirtySetKey, flushCounters, flushTribeVisitors, getCounterDeltas, getCounterDeltasBatch,
  getDirtyPostIds, incrementCounter, tribeVisitorsDirtyKey,
} from '../../../src/modules/feed/counters';

beforeEach(() => {
  vi.clearAllMocks();
  h.returning.mockResolvedValue([{ id: 'row' }]);
});

describe('compteurs temps réel', () => {
  it('incrémente le delta Redis et marque le post comme sale', async () => {
    h.redis.incr.mockResolvedValue(3);
    await expect(incrementCounter('p1', 'likes')).resolves.toBe(3);
    expect(h.redis.incr).toHaveBeenCalledWith('post:p1:d:likes');
    expect(h.redis.zadd).toHaveBeenCalledWith(dirtySetKey, expect.any(Number), 'p1');
  });

  it('décrémente (unlike) et marque le post comme sale', async () => {
    h.redis.decr.mockResolvedValue(-1);
    await expect(decrementCounter('p1', 'saves')).resolves.toBe(-1);
    expect(h.redis.decr).toHaveBeenCalledWith('post:p1:d:saves');
    expect(h.redis.zadd).toHaveBeenCalledWith(dirtySetKey, expect.any(Number), 'p1');
  });

  it('lit les cinq deltas, les valeurs absentes valent 0', async () => {
    h.redis.mget.mockResolvedValue(['2', null, '-1', null, '5']);
    await expect(getCounterDeltas('p1')).resolves.toEqual({ likes: 2, comments: 0, views: -1, saves: 0, shares: 5 });
    expect(h.redis.mget).toHaveBeenCalledWith([
      'post:p1:d:likes', 'post:p1:d:comments', 'post:p1:d:views', 'post:p1:d:saves', 'post:p1:d:shares',
    ]);
  });

  it('batch : un seul mget pour plusieurs posts, clés alignées par post', async () => {
    h.redis.mget.mockResolvedValue(['1', null, null, null, null, null, '3', null, null, '2']);
    const result = await getCounterDeltasBatch(['p1', 'p2', 'p1']);
    expect(h.redis.mget).toHaveBeenCalledTimes(1);
    expect(h.redis.mget).toHaveBeenCalledWith([
      'post:p1:d:likes', 'post:p1:d:comments', 'post:p1:d:views', 'post:p1:d:saves', 'post:p1:d:shares',
      'post:p2:d:likes', 'post:p2:d:comments', 'post:p2:d:views', 'post:p2:d:saves', 'post:p2:d:shares',
    ]);
    expect(result.get('p1')).toEqual({ likes: 1, comments: 0, views: 0, saves: 0, shares: 0 });
    expect(result.get('p2')).toEqual({ likes: 0, comments: 3, views: 0, saves: 0, shares: 2 });
    expect(result.size).toBe(2);
  });

  it('batch : liste vide = aucun appel Redis', async () => {
    await expect(getCounterDeltasBatch([])).resolves.toEqual(new Map());
    expect(h.redis.mget).not.toHaveBeenCalled();
  });

  it('liste les posts sales avec la limite demandée', async () => {
    h.redis.zrange.mockResolvedValue(['a', 'b']);
    await expect(getDirtyPostIds(2)).resolves.toEqual(['a', 'b']);
    expect(h.redis.zrange).toHaveBeenCalledWith(dirtySetKey, 0, 1);
  });
});

const KEYS_P1 = ['post:p1:d:likes', 'post:p1:d:comments', 'post:p1:d:views', 'post:p1:d:saves', 'post:p1:d:shares'];

describe('flushCounters', () => {
  it('sans delta : aucune écriture en base, le script retire le post de l’ensemble sale', async () => {
    h.redis.mget.mockResolvedValue([null, null, null, null, null]);
    await expect(flushCounters(['p1'])).resolves.toBe(0);
    expect(h.update).not.toHaveBeenCalled();
    expect(h.redis.eval).toHaveBeenCalledWith(expect.stringContaining('DECRBY'), 6, dirtySetKey, ...KEYS_P1, 'p1', '0', '0', '0', '0', '0');
  });

  it('écrit en base d’abord, puis soustrait EXACTEMENT les montants écrits (jamais de DEL aveugle)', async () => {
    h.redis.mget.mockResolvedValue(['4', null, '0', '-2', null]);
    const order: string[] = [];
    h.returning.mockImplementation(async () => { order.push('update'); return [{ id: 'p1' }]; });
    h.redis.eval.mockImplementation(async () => { order.push('commit'); return 1; });

    await expect(flushCounters(['p1'])).resolves.toBe(1);
    expect(order).toEqual(['update', 'commit']);
    const payload = (h.set.mock.calls[0] as unknown as [Record<string, unknown>])[0];
    expect(Object.keys(payload).sort()).toEqual(['likes', 'saves', 'updatedAt']);
    expect(h.redis.eval).toHaveBeenCalledWith(expect.any(String), 6, dirtySetKey, ...KEYS_P1, 'p1', '4', '0', '0', '-2', '0');
    expect(h.redis.del).not.toHaveBeenCalled();
    expect(h.redis.zrem).not.toHaveBeenCalled();
  });

  it('un échec de l’UPDATE ne touche pas aux deltas Redis (rien n’est perdu)', async () => {
    h.redis.mget.mockResolvedValue(['1', null, null, null, null]);
    h.returning.mockRejectedValueOnce(new Error('db down'));
    await expect(flushCounters(['p1'])).rejects.toThrow('db down');
    expect(h.redis.eval).not.toHaveBeenCalled();
  });

  it('ne compte pas un post supprimé entre-temps (UPDATE sans ligne)', async () => {
    h.redis.mget.mockResolvedValue(['3', null, null, null, null]);
    h.returning.mockResolvedValue([]);
    await expect(flushCounters(['gone'])).resolves.toBe(0);
    expect(h.redis.eval).toHaveBeenCalledTimes(1); // commit du flush quand même (delta abandonné)
  });

  it('compte uniquement les posts réellement écrits en base', async () => {
    h.redis.mget
      .mockResolvedValueOnce(['1', null, null, null, null])
      .mockResolvedValueOnce([null, null, null, null, null])
      .mockResolvedValueOnce([null, '2', null, null, null]);
    await expect(flushCounters(['a', 'b', 'c'])).resolves.toBe(2);
    expect(h.update).toHaveBeenCalledTimes(2);
    expect(h.redis.eval).toHaveBeenCalledTimes(3);
  });
});

describe('flushTribeVisitors', () => {
  it('ne fait rien quand aucune tribu n’est sale', async () => {
    h.redis.zrange.mockResolvedValue([]);
    await expect(flushTribeVisitors()).resolves.toBe(0);
    expect(h.update).not.toHaveBeenCalled();
  });

  it('applique les deltas non nuls, puis valide chaque tribu par le script atomique', async () => {
    h.redis.zrange.mockResolvedValue(['t1', 't2']);
    h.redis.get.mockResolvedValueOnce('7').mockResolvedValueOnce('0');
    await expect(flushTribeVisitors()).resolves.toBe(1);
    expect(h.update).toHaveBeenCalledTimes(1);
    expect(h.redis.eval).toHaveBeenCalledWith(expect.any(String), 2, tribeVisitorsDirtyKey, 'tribe:t1:visitors', 't1', '7');
    expect(h.redis.eval).toHaveBeenCalledWith(expect.any(String), 2, tribeVisitorsDirtyKey, 'tribe:t2:visitors', 't2', '0');
    expect(h.redis.del).not.toHaveBeenCalled();
  });

  it('ne compte pas une tribu supprimée avant le flush (UPDATE sans ligne)', async () => {
    h.redis.zrange.mockResolvedValue(['gone']);
    h.redis.get.mockResolvedValue('5');
    h.returning.mockResolvedValue([]);
    await expect(flushTribeVisitors()).resolves.toBe(0);
    expect(h.redis.eval).toHaveBeenCalledTimes(1);
  });
});
