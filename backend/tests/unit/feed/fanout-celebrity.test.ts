import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * #352 — le seuil « célébrité » se décide sur un compteur (SCARD/COUNT), jamais
 * en chargeant la liste complète des abonnés ; sous le seuil, le push itère par
 * lots bornés (SSCAN ou pagination keyset DB).
 */
const H = vi.hoisted(() => ({
  scard: 0,
  count: 0,
  selectCalls: 0,
  smembersCalls: 0,
  sscanCalls: 0,
  pages: [] as string[][],
  sscanPages: [] as Array<[string, string[]]>,
  zadds: [] as Array<[string, string, string]>,
}));

vi.mock('../../../src/infrastructure/redis', () => {
  const pipe = {
    zadd: vi.fn((key: string, _score: number, member: string) => {
      H.zadds.push([key, String(_score), member]);
    }),
    zremrangebyrank: vi.fn(),
    exec: vi.fn(async () => []),
  };
  return {
    redis: {
      scard: vi.fn(async () => H.scard),
      smembers: vi.fn(async () => {
        H.smembersCalls++;
        return [];
      }),
      sscan: vi.fn(async () => {
        H.sscanCalls++;
        return H.sscanPages.shift() ?? ['0', []];
      }),
      sadd: vi.fn(async () => 1),
      expire: vi.fn(async () => 1),
      multi: vi.fn(() => pipe),
    },
  };
});

vi.mock('../../../src/infrastructure/database', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../../../src/infrastructure/database')>();
  const chain: Record<string, unknown> = {};
  const self = {
    from: () => self,
    where: () => self,
    orderBy: () => self,
    limit: () => Promise.resolve((H.pages.shift() ?? []).map((followerId) => ({ followerId }))),
    // thenable : la requête COUNT se termine au where(), la liste passe par limit().
    then: (resolve: (v: Array<Record<string, unknown>>) => void) => resolve([{ n: H.count }]),
  };
  Object.assign(chain, self);
  const db = {
    select: vi.fn(() => {
      H.selectCalls++;
      return self;
    }),
  };
  return { db, schema: orig.schema };
});

import { fanoutPostToFollowers, CELEBRITY_FOLLOWER_THRESHOLD, followingKey } from '../../../src/modules/feed/fanout';

beforeEach(() => {
  vi.clearAllMocks();
  H.scard = 0;
  H.count = 0;
  H.selectCalls = 0;
  H.smembersCalls = 0;
  H.sscanCalls = 0;
  H.pages = [];
  H.sscanPages = [];
  H.zadds = [];
});

describe('fanout célébrité (#352)', () => {
  it('SCARD au seuil (cache Redis) : skip sans lire la liste ni la DB', async () => {
    H.scard = CELEBRITY_FOLLOWER_THRESHOLD;

    const result = await fanoutPostToFollowers('post-1', 'author-1');

    expect(result).toEqual({ pushed: 0, skipped: true });
    expect(H.smembersCalls).toBe(0);
    expect(H.selectCalls).toBe(0);
    expect(H.zadds).toEqual([]);
  });

  it('cache froid + COUNT DB au seuil : skip sans SSCAN ni liste', async () => {
    H.scard = 0;
    H.count = CELEBRITY_FOLLOWER_THRESHOLD + 1;

    const result = await fanoutPostToFollowers('post-2', 'author-2');

    expect(result).toEqual({ pushed: 0, skipped: true });
    expect(H.smembersCalls).toBe(0);
    expect(H.sscanCalls).toBe(0);
    expect(H.zadds).toEqual([]);
  });

  it('sous le seuil, cache chaud : SSCAN par pages, push cumulé', async () => {
    H.scard = 3;
    H.sscanPages = [
      ['7', ['f-a', 'f-b']],
      ['0', ['f-c']],
    ];

    const result = await fanoutPostToFollowers('post-3', 'author-3');

    expect(result).toEqual({ pushed: 3, skipped: false });
    expect(H.smembersCalls).toBe(0);
    // zadd(clé du feed du follower, score, postId) : le follower est dans la clé.
    expect(H.zadds.map(([k]) => k)).toEqual([followingKey('f-a'), followingKey('f-b'), followingKey('f-c')]);
    expect(H.zadds.map(([, , m]) => m)).toEqual(['post-3', 'post-3', 'post-3']);
  });

  it('sous le seuil, cache froid : pagination DB bornée et amorçage du cache', async () => {
    H.scard = 0;
    H.count = 2;
    H.pages = [['f-x', 'f-y']];

    const result = await fanoutPostToFollowers('post-4', 'author-4');

    expect(result).toEqual({ pushed: 2, skipped: false });
    expect(H.smembersCalls).toBe(0);
    expect(H.zadds.map(([k]) => k)).toEqual([followingKey('f-x'), followingKey('f-y')]);
    expect(H.zadds.map(([, , m]) => m)).toEqual(['post-4', 'post-4']);
  });
});
