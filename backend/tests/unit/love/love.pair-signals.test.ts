import { describe, expect, it } from 'vitest';
import { EMPTY_PAIR_CONTEXT, NOVELTY_SATURATION, noveltyScore } from '../../../src/modules/love/love.pair-signals';
import { scorePair } from '../../../src/modules/love/love.reciprocity';
import type { LoveFeatures } from '../../../src/modules/love/love.types';

const f = (id: string): LoveFeatures => ({
  id, values: ['respect'], hardValues: ['respect'], lifestyle: ['travel'], languages: ['fr'],
  goal: 'serious', intercultural: false, radiusKm: null, position: null,
  completed: true, age: 30, gender: null, country: null,
});

describe('nouveauté (historique d’exposition réel)', () => {
  it('jamais proposé ⇒ 1, saturation à 3 expositions, décroissance monotone', () => {
    expect(noveltyScore(0)).toBe(1);
    expect(noveltyScore(3)).toBe(0);
    expect(noveltyScore(10)).toBe(0);
    expect(NOVELTY_SATURATION).toBe(3);
    for (let n = 0; n < 3; n += 1) {
      expect(noveltyScore(n + 1)!).toBeLessThan(noveltyScore(n)!);
    }
  });

  it('bornée [0,1] et null sur historique invalide ou indisponible', () => {
    for (const n of [0, 1, 2, 3, 100]) {
      const s = noveltyScore(n)!;
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(1);
    }
    expect(noveltyScore(Number.NaN)).toBeNull();
    expect(noveltyScore(-1)).toBeNull();
    expect(EMPTY_PAIR_CONTEXT.novelty).toBeNull();
  });

  it('branchée dans W10/W4 : la disponibilité change couverture et rayons', () => {
    const a = f('a');
    const b = f('b');
    const cold = scorePair(a, b);
    const fresh = scorePair(a, b, { comm: null, novelty: 1 });
    const stale = scorePair(a, b, { comm: null, novelty: 0 });
    expect(cold.unavailable).toContain('novelty');
    expect(fresh.unavailable).not.toContain('novelty');
    expect(fresh.confidence).toBeGreaterThan(cold.confidence);
    expect(fresh.p).toBeGreaterThan(stale.p);
    expect(fresh.breakdown).toEqual(cold.breakdown);
  });
});
