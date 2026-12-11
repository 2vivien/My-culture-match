import { describe, expect, it } from 'vitest';
import { confidence, reciprocity, scorePair } from '../../../src/modules/love/love.reciprocity';
import type { LoveFeatures } from '../../../src/modules/love/love.types';

/** Fixture canonique A3 : aucun questionnaire, values + langues présents, objectif indisponible. */
const cold = (id: string): LoveFeatures => ({
  id, values: ['respect', 'honnêteté', 'famille'], hardValues: [], lifestyle: [],
  languages: ['fr', 'en'], goal: null, intercultural: false, radiusKm: null,
  position: null, completed: false, age: 30, gender: null, country: null,
});

describe('réciprocité et confiance', () => {
  it('moyenne géométrique (0,95 × 0,20) = 0,4359', () => {
    expect(reciprocity(0.95, 0.2)).toBeCloseTo(0.435889894, 6);
    expect(reciprocity(Number.NaN, 1)).toBe(0);
  });

  it('cold start canonique : D={recip,values,culture}, C=0,30', () => {
    const score = scorePair(cold('a'), cold('b'));
    expect(score.unavailable).toEqual(['goals', 'interests', 'distance', 'communication', 'novelty']);
    expect(score.confidence).toBeCloseTo(0.3, 10);
    expect(score.breakdown).toEqual({ values: 100, goals: 50, language: 100, culture: 100, interests: 50 });
  });

  it('variante objectif dérivé de la requête : C=0,37', () => {
    const a = { ...cold('a'), goal: 'serious' as const };
    const b = { ...cold('b'), goal: 'serious' as const };
    expect(confidence(0.74, false, false)).toBeCloseTo(0.37, 10);
    expect(scorePair(a, b).confidence).toBeCloseTo(0.37, 10);
  });

  it('UI bornée [0,97], sans plancher 50', () => {
    const a = { ...cold('a'), values: ['respect'], languages: [] };
    const b = { ...cold('b'), values: ['aventure'], languages: [] };
    const score = scorePair(a, b);
    expect(score.ui).toBeGreaterThanOrEqual(0);
    expect(score.ui).toBeLessThan(50);
    expect(score.ui).toBeLessThanOrEqual(97);
    expect(Number.isFinite(score.raw) && Number.isFinite(score.p)).toBe(true);
  });

  it('mots-clés (#336) : recouvrement positif chez le candidat relève interests, côté demandeur seul', () => {
    const a = cold('a');
    const b = { ...cold('b'), lifestyle: ['travel', 'music', 'sport', 'cooking', 'reading'] };
    const base = scorePair(a, b);
    const withKeywords = scorePair(a, b, undefined, ['travel']);
    expect(base.components.interests).toBe(0);
    expect(withKeywords.components.interests).toBe(1);
    expect(withKeywords.breakdown.interests).toBe(100);
    expect(withKeywords.ui).toBeGreaterThanOrEqual(base.ui);
    // Le candidat n'a rien demandé : son score directionnel ne bouge pas.
    expect(withKeywords.directedBA).toBe(base.directedBA);
    expect(withKeywords.directedAB).toBeGreaterThanOrEqual(base.directedAB);
  });

  it('mots-clés (#336) : absent chez le candidat = aucune pénalité (souple), pas de double comptage', () => {
    const a = cold('a');
    const b = { ...cold('b'), lifestyle: ['sport'] };
    const base = scorePair(a, b);
    const absent = scorePair(a, b, undefined, ['travel']);
    expect(absent.components.interests).toBe(base.components.interests);
    expect(absent.ui).toBe(base.ui);
    expect(absent.raw).toBe(base.raw);
    // Deux mots-clés sur trois présents : couverture 2/3, comptée une seule fois.
    const partial = scorePair({ ...a, lifestyle: ['travel'] }, { ...b, lifestyle: ['travel', 'music'] }, undefined, ['travel', 'music', 'sport']);
    expect(partial.components.interests).toBeCloseTo(2 / 3, 12);
  });

  it('confidence : bornes et profils complets', () => {
    expect(confidence(0.86, true, true)).toBeCloseTo(0.86, 10);
    expect(confidence(0.86, true, false)).toBeCloseTo(0.43, 10);
    expect(confidence(Number.NaN, false, false)).toBe(0);
  });
});
