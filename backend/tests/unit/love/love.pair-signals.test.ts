import { describe, expect, it } from 'vitest';
import {
  COMM_SATURATION, EMPTY_PAIR_CONTEXT, NOVELTY_SATURATION,
  commScore, exchangesByCandidate, noveltyScore,
} from '../../../src/modules/love/love.pair-signals';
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

  it('communication : saturation à 3 échanges réciproques, monotone, jamais inventée', () => {
    expect(commScore(0, 0)).toBeNull();
    expect(commScore(5, 0)).toBe(0); // unidirectionnel : aucun échange réciproque
    expect(COMM_SATURATION).toBe(3);
    expect(commScore(1, 1)).toBeCloseTo(1 / 3, 10);
    expect(commScore(2, 2)).toBeCloseTo(2 / 3, 10);
    expect(commScore(3, 3)).toBe(1);
    expect(commScore(50, 50)).toBe(1);
    expect(commScore(Number.NaN, 1)).toBeNull();
    for (const [out, inc] of [[0, 1], [1, 1], [2, 2], [3, 3]] as const) {
      const value = commScore(out, inc)!;
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it('agrège les messages 1:1 par candidat sans confondre les sens', () => {
    const counts = exchangesByCandidate([
      { candidateId: 'b', senderId: 'a', count: 2 },
      { candidateId: 'b', senderId: 'c', count: 5 },
      { candidateId: 'd', senderId: 'a', count: 1 },
    ], 'a');
    expect(counts.get('b')).toEqual({ outgoing: 2, incoming: 5 });
    expect(counts.get('d')).toEqual({ outgoing: 1, incoming: 0 });
    expect(commScore(2, 5)).toBeCloseTo(2 / 3, 10);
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

  it('comm disponible retire communication de unavailable et augmente la confiance', () => {
    const a = f('a');
    const b = f('b');
    const without = scorePair(a, b, { comm: null, novelty: 1 });
    const withComm = scorePair(a, b, { comm: 1, novelty: 1 });
    expect(without.unavailable).toContain('communication');
    expect(withComm.unavailable).not.toContain('communication');
    expect(withComm.confidence).toBeGreaterThan(without.confidence);
    expect(withComm.p).toBeGreaterThan(without.p);
    expect(withComm.breakdown).toEqual(without.breakdown);
  });
});
