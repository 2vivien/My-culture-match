import { describe, expect, it } from 'vitest';
import { filterFeedCandidates, paginateFeed, resolveFeedPageLimit } from '../../../src/modules/feed/feed.contract';

const posts = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, author: { id: `a${i}` } }));

describe('feed — contrat legacy (flags OFF, identique à main)', () => {
  it('limit=5 retourne 5 posts et aucun filtrage « déjà vus »', () => {
    const all = posts(6);
    const candidates = filterFeedCandidates(all, new Set(), 'viewer', null);
    expect(candidates).toEqual(all);
    const { items, consumed } = paginateFeed(candidates, 0, 5, false);
    expect(items.map((p) => p.id)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4']);
    expect(consumed).toBe(5);
  });

  it('conserve la limite brute du contrat HTTP sans plancher ni repli', () => {
    expect(resolveFeedPageLimit(5, false)).toBe(5);
    expect(resolveFeedPageLimit(1, false)).toBe(1);
    expect(paginateFeed(posts(5), 2, 5, false).consumed).toBe(5);
  });

  it('exclut toujours les auteurs bloqués et les posts propres', () => {
    const all = [...posts(2), { id: 'own', author: { id: 'viewer' } }, { id: 'blocked', author: { id: 'bad' } }];
    expect(filterFeedCandidates(all, new Set(['bad']), 'viewer', null).map((p) => p.id)).toEqual(['p0', 'p1']);
  });

  it('V2 seulement : filtre les vus et applique le plancher de 10', () => {
    expect(filterFeedCandidates(posts(2), new Set(), 'viewer', new Set(['p0'])).map((p) => p.id)).toEqual(['p1']);
    expect(resolveFeedPageLimit(5, true)).toBe(10);
    expect(paginateFeed(posts(12), 0, 5, true).items).toHaveLength(10);
  });
});
