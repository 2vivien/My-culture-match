import { describe, expect, it } from 'vitest';
import { mergeFollowingCandidates, pairsFromWithScores } from '../../../src/modules/feed/following.merge';

describe('#173 — fil Abonnements hybride (push + pull)', () => {
  it('fusionne posts poussés et posts des comptes populaires, du plus récent au plus ancien', () => {
    const pushed = [['a', 300], ['b', 100]] as const;
    const pulled = [['c', 200], ['d', 50]] as const;
    expect(mergeFollowingCandidates(pushed, pulled, 10)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('dédoublonne en gardant la date la plus récente', () => {
    expect(mergeFollowingCandidates([['a', 100]], [['a', 400], ['b', 200]], 10)).toEqual(['a', 'b']);
  });

  it('respecte la limite', () => {
    const pushed = Array.from({ length: 150 }, (_, i) => [`p${i}`, i] as const);
    expect(mergeFollowingCandidates(pushed, [], 100)).toHaveLength(100);
  });

  it('sans compte populaire suivi, rend exactement le fil poussé', () => {
    expect(mergeFollowingCandidates([['x', 2], ['y', 1]], [], 100)).toEqual(['x', 'y']);
  });

  it('convertit la réponse ZREVRANGE WITHSCORES', () => {
    expect(pairsFromWithScores(['a', '3', 'b', '1.5'])).toEqual([['a', 3], ['b', 1.5]]);
    expect(pairsFromWithScores([])).toEqual([]);
  });
});
