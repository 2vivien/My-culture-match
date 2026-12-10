import { describe, expect, it } from 'vitest';
import {
  buildComponents, culturalScore, distanceScore, goalMatrix,
  languageScore, valuesScore,
} from '../../../src/modules/love/love.components';
import { toBreakdown } from '../../../src/modules/love/love.breakdown';
import { coverage, haversineKm, jaccard, safe01 } from '../../../src/modules/love/love.math';
import type { LoveFeatures } from '../../../src/modules/love/love.types';

const features = (over: Partial<LoveFeatures> = {}): LoveFeatures => ({
  id: 'u', values: [], hardValues: [], lifestyle: [], languages: [], goal: null,
  intercultural: false, radiusKm: null, position: null, completed: true, age: 30,
  gender: null, country: null, ...over,
});

describe('math et composantes pures', () => {
  it('jaccard vide = indisponible, coverage est asymétrique', () => {
    expect(jaccard([], [])).toBeNull();
    expect(jaccard(['a'], ['a'])).toBe(1);
    expect(coverage(['a', 'b'], ['a'])).toBe(0.5);
    expect(coverage(['a'], ['a', 'b'])).toBe(1);
    expect(safe01(Number.NaN)).toBeNull();
  });

  it('objectif : égal, open, croisé, bonus interculturel plafonné', () => {
    expect(goalMatrix('serious', 'serious', false, false)).toBe(1);
    expect(goalMatrix('serious', 'open', false, false)).toBe(0.5);
    expect(goalMatrix('serious', 'casual', false, false)).toBe(0.25);
    expect(goalMatrix('serious', 'casual', true, true)).toBe(0.35);
    expect(goalMatrix(null, 'serious', false, false)).toBeNull();
  });

  it('langues sans partage = 0,5 ; culture se renormalise sur la langue', () => {
    expect(languageScore(['fr'], ['en'])).toBe(0.5);
    expect(languageScore([], ['fr'])).toBeNull();
    expect(culturalScore([], [], 1)).toBe(1);
    expect(culturalScore([], [], null)).toBeNull();
  });

  it('Haversine et distance exp(-d/tau)', () => {
    const d = haversineKm(0, 0, 0, 1);
    expect(d).toBeGreaterThan(111);
    expect(d).toBeLessThan(112);
    expect(distanceScore(0, 50, 100)).toBe(1);
    expect(distanceScore(50, 50, 100)).toBeCloseTo(Math.exp(-1), 6);
    expect(distanceScore(10, null, 50)).toBeNull();
    expect(haversineKm(Number.NaN, 0, 0, 0)).toBeNull();
  });

  it('S_val pondère les valeurs non négociables W_HARD=2', () => {
    const a = features({ values: ['respect', 'famille'], hardValues: ['respect'] });
    const b = features({ values: ['respect', 'aventure'] });
    // union 3 : respect (2) + famille (1) + aventure (1) ; partagé = respect (2) → 2/4
    expect(valuesScore(a, b)).toBe(0.5);
  });

  it('composantes et breakdown finies : indisponible = 50', () => {
    const c = buildComponents(features(), features());
    for (const v of Object.values(c)) expect(v === null || Number.isFinite(v)).toBe(true);
    expect(toBreakdown({ values: null, goal: 1, language: null, culture: null, interests: null }))
      .toEqual({ values: 50, goals: 100, language: 50, culture: 50, interests: 50 });
  });
});
