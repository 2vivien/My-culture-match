import { describe, it, expect } from 'vitest';
import { bayes, clamp01, countryCode, decay, jaccard, logcap, normTokens, saturation, weightedJaccard } from '../../../src/modules/recommendation/community/normalize';

describe('normalize — opérateurs bornés', () => {
  it('clamp01 borne et neutralise les valeurs non finies', () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(4)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('logcap sature et refuse une capacité nulle', () => {
    expect(logcap(0, 12)).toBe(0);
    expect(logcap(12, 12)).toBe(1);
    expect(logcap(1e9, 12)).toBe(1);
    expect(logcap(5, 0)).toBe(0);
    expect(logcap(Number.NaN, 12)).toBe(0);
  });

  it('jaccard est neutre à 0,5 pour deux ensembles vides', () => {
    expect(jaccard([], [])).toBe(0.5);
    expect(jaccard(['a', 'b'], ['b', 'c'])).toBeCloseTo(1 / 3, 5);
    expect(jaccard(['a'], [])).toBe(0);
  });

  it('weightedJaccard agrège les poids sans dépasser 1', () => {
    expect(weightedJaccard({}, {})).toBe(0.5);
    expect(weightedJaccard({ a: 1 }, { a: 1, b: 1 })).toBeCloseTo(0.5, 5);
  });

  it('saturation suit 1-exp(-k·n) sans plafond préalable', () => {
    expect(saturation(0, 0.7)).toBe(0);
    expect(saturation(10, 0.7)).toBeCloseTo(1 - Math.exp(-7), 8);
    expect(saturation(20, 0.7)).toBeGreaterThan(saturation(10, 0.7));
    expect(decay(30, 30)).toBeCloseTo(Math.exp(-1), 8);
    expect(decay(-5, 30)).toBe(1);
  });

  it('bayes donne 6/11 et 5/11 pour un seul observation (k=10)', () => {
    expect(bayes(1, 1)).toBeCloseTo(6 / 11, 8);
    expect(bayes(0, 1)).toBeCloseTo(5 / 11, 8);
    expect(bayes(Number.NaN, 5)).toBe(0.5);
  });

  it('normTokens retire accents, stopwords et tokens courts', () => {
    expect(normTokens('Cuisine Béninoise et du Fon')).toEqual(['cuisine', 'beninoise', 'fon']);
    expect(normTokens(null)).toEqual([]);
  });

  it('countryCode accepte seulement les codes de la liste blanche', () => {
    expect(countryCode(' sn ', ['SN', 'BJ'])).toBe('SN');
    expect(countryCode('ZZ', ['SN', 'BJ'])).toBeNull();
    expect(countryCode('SEN', ['SN'])).toBeNull();
  });
});
