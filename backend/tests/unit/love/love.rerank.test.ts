import { describe, expect, it } from 'vitest';
import { compareRankable, rerank, tokenSimilarity, type Rankable } from '../../../src/modules/love/love.rerank';

const r = (id: string, p: number, tokens: string[], country: string | null = 'FR', goal: Rankable['goal'] = 'serious'): Rankable => ({
  id, p, confidence: 0.8, reciprocity: 0.7, complete: 1,
  tokens: new Set(tokens), country, goal,
});

describe('MMR, caps et départage', () => {
  it('similarité de jetons=', () => {
    expect(tokenSimilarity(new Set(['a', 'b']), new Set(['a', 'c']))).toBeCloseTo(1 / 3, 6);
    expect(tokenSimilarity(new Set<string>(), new Set<string>())).toBe(0);
  });

  it('un profil distinct entre dans le Top 4 malgré un score plus bas', () => {
    const items = [
      r('c1', 0.9, ['a', 'b']), r('c2', 0.89, ['a', 'b']), r('c3', 0.88, ['a', 'b']),
      r('d1', 0.86, ['x', 'y']), r('d2', 0.84, ['x', 'y']),
    ];
    expect(rerank(items, 4, 0.75, 2, 3).map((x) => x.id)).toEqual(['c1', 'd1', 'c2', 'c3']);
  });

  it('déterminisme : ordre d’entrée inversé ⇒ même sélection', () => {
    const items = [r('a', 0.8, ['a']), r('b', 0.8, ['b']), r('c', 0.79, ['c']), r('d', 0.78, ['d'])];
    const forward = rerank(items, 4, 0.75, 2, 3).map((x) => x.id);
    const backward = rerank([...items].reverse(), 4, 0.75, 2, 3).map((x) => x.id);
    expect(forward).toEqual(backward);
  });

  it('caps pays et départage id ASC', () => {
    const items = [
      r('z', 0.8, ['a'], 'FR'), r('a', 0.8, ['b'], 'FR'),
      r('s1', 0.7, ['c'], 'SN'), r('s2', 0.69, ['d'], 'SN'),
    ];
    // k=2 : il existe une alternative SN, le cap FR doit être respecté sans relâchement.
    expect(rerank(items, 2, 0.75, 1, 3).map((x) => x.country)).toEqual(['FR', 'SN']);
    expect(compareRankable(r('z', 0.8, ['a']), r('a', 0.8, ['b']))).toBeGreaterThan(0);
  });
});
