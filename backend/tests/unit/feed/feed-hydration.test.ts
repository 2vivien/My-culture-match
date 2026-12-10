import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

// Les expressions drizzle sont factices ici : on vérifie l'indexation, pas la génération SQL.
vi.mock('drizzle-orm', () => ({ and: (...a: unknown[]) => a, eq: (...a: unknown[]) => a, inArray: (...a: unknown[]) => a }));

const h = vi.hoisted(() => ({ db: { select: vi.fn() }, redis: { mget: vi.fn() }, hidden: vi.fn(), access: vi.fn() }));
vi.mock('../../../src/infrastructure/database', () => ({
  db: h.db,
  schema: {
    posts: { id: 'posts.id', authorId: 'posts.authorId', tribeId: 'posts.tribeId', flairId: 'posts.flairId', status: 'posts.status' },
    users: { id: 'users.id' }, tribes: { id: 'tribes.id' }, tribeFlairs: { id: 'tribeFlairs.id' },
    postLikes: { postId: 'postLikes.postId', userId: 'postLikes.userId' }, saves: { postId: 'saves.postId', userId: 'saves.userId' },
    postVotes: { postId: 'postVotes.postId', userId: 'postVotes.userId' },
  },
}));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/modules/tribes/tribes.access', () => ({ unreadableTribeIds: h.hidden }));
vi.mock('../../../src/modules/consent/consent.service', () => ({ viewableFieldsFor: h.access }));

import { countersByPostId, getPostsByIdsBatch, repostOriginalIds } from '../../../src/modules/recommendation/feed/feed-hydration';

const row = (id: string, extra: Record<string, unknown> = {}) => ({
  id, authorId: 'u1', tribeId: null, flairId: null, type: 'Text', title: null, body: null, mediaUrls: null,
  linkUrl: null, tags: [], status: 'published', pinned: false, score: 1,
  likes: 0, comments: 0, views: 0, saves: 0, shares: 0, originalPostId: null,
  createdAt: new Date('2026-01-01T00:00:00Z'), updatedAt: new Date('2026-01-01T00:00:00Z'), ...extra,
});

const likes: Record<string, number> = { a: 10, b: 20, c: 30, d: 40, orig: 99 };

beforeEach(() => {
  vi.clearAllMocks();
  h.hidden.mockResolvedValue(new Set());
  h.access.mockResolvedValue(new Map([['u1', { profile: true, photos: true }]]));
  h.redis.mget.mockImplementation(async (...keys: string[]) => keys.map((k) => {
    const m = /^post:([^:]+):d:likes$/.exec(k);
    return m ? String(likes[m[1]!] ?? 0) : '0';
  }));
});

describe('feed — hydratation en lot', () => {
  it('indexe les compteurs par postId, pas par position après filtrage', () => {
    const values = ['10', '0', '0', '0', '0', '20', '0', '0', '0', '0', '30', '0', '0', '0', '0'];
    const counters = countersByPostId(['a', 'b', 'c'], values);
    expect(counters.get('a')![0]).toBe(10);
    expect(counters.get('c')![0]).toBe(30); // le voisin du post filtré garde son compteur
  });

  it('ne conserve que les originaux de reposts', () => {
    expect(repostOriginalIds([row('a', { type: 'Repost', originalPostId: 'o1' }), row('b'), row('c', { type: 'Repost', originalPostId: 'o1' })])).toEqual(['o1']);
  });

  it('un post filtré au milieu ne décale pas les compteurs des voisins et résout le repost', async () => {
    h.db.select
      .mockReturnValueOnce(chain([row('a', { type: 'Repost', originalPostId: 'orig' }), row('b', { status: 'flagged' }), row('c'), row('d')]))
      .mockReturnValueOnce(chain([row('orig')]))
      .mockReturnValueOnce(chain([{ id: 'u1', name: 'User', username: 'user', avatar: 'a', level: 1, glow: 'none' }]))
      .mockReturnValueOnce(chain([])) // likes
      .mockReturnValueOnce(chain([])) // saves
      .mockReturnValueOnce(chain([])); // votes
    const out = await getPostsByIdsBatch(['a', 'b', 'c', 'd'], 'viewer');
    expect(out.map((p) => p.id)).toEqual(['a', 'c', 'd']);
    expect(out.map((p) => p.likes)).toEqual([10, 30, 40]);
    expect(out[0]!.originalPost?.id).toBe('orig');
    expect(out[0]!.originalPost?.likes).toBe(99);
  });
});
