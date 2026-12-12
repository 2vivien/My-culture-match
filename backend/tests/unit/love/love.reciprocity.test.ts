import { describe, expect, it } from 'vitest';
import { natalChart } from '../../../src/modules/love/love.astro';
import { communicationScore, confidence, conflictScore, reciprocity, scorePair } from '../../../src/modules/love/love.reciprocity';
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

  it('langue parlée commune : signal fort même si l’autre est multilingue (pas de dilution)', () => {
    const a = { ...cold('a'), languages: ['fr'] };
    const b = { ...cold('b'), languages: ['fr', 'en', 'wolof', 'es', 'ar'] };
    const score = scorePair(a, b);
    expect(score.components.language).toBe(1);
    expect(score.breakdown.language).toBe(100);
    expect(score.components.culture).toBe(1);
    expect(score.reasons).toContain('Langues compatibles');
  });

  it('aucune langue parlée commune : composante neutre 0,5, jamais éliminatoire ni raison', () => {
    const a = { ...cold('a'), languages: ['fr'] };
    const b = { ...cold('b'), languages: ['en'] };
    const score = scorePair(a, b);
    expect(score.components.language).toBe(0.5);
    expect(score.breakdown.language).toBe(50);
    expect(score.reasons).not.toContain('Langues compatibles');
  });

  it('contexte culturel déclaré commun : lecture interne + raison générique, sans détail sensible', () => {
    const declared = { declaredContext: { ethnicity: 'wolof', situation: 'celibataire' } };
    const score = scorePair({ ...cold('a'), ...declared }, { ...cold('b'), ...declared });
    expect(score.components.context).toBe(1);
    expect(score.reasons).toContain('Contexte culturel proche');
    const joined = score.reasons.join(' ').toLowerCase();
    for (const forbidden of ['wolof', 'celibataire', 'célibataire']) expect(joined).not.toContain(forbidden);
    // Breakdown inchangé : toujours les 5 nombres historiques, aucun champ contexte.
    expect(Object.keys(score.breakdown).sort()).toEqual(['culture', 'goals', 'interests', 'language', 'values']);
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

  it('communication déclarée (Q7) : même=1, proximités, none/absent = indisponible', () => {
    expect(communicationScore('daily', 'daily')).toBe(1);
    expect(communicationScore('frequent', 'daily')).toBe(0.85);
    expect(communicationScore('daily', 'spontaneous')).toBe(0.6);
    expect(communicationScore('none', 'daily')).toBeNull();
    expect(communicationScore(undefined, 'daily')).toBeNull();
  });

  it('désaccord déclaré (Q8) : différent ≠ incompatible (plancher 0,5), depends neutre', () => {
    expect(conflictScore('reflect', 'reflect')).toBe(1);
    expect(conflictScore('immediate', 'distance')).toBe(0.5);
    expect(conflictScore('distance', 'reflect')).toBe(0.8);
    expect(conflictScore('depends', 'reflect')).toBeNull();
  });

  it('préférences déclarées des deux côtés rendent la communication disponible et relèvent le score', () => {
    const base = scorePair(cold('a'), cold('b'));
    expect(base.unavailable).toContain('communication');
    const a = { ...cold('a'), communication: 'daily' as const };
    const b = { ...cold('b'), communication: 'daily' as const, conflictStyle: 'reflect' as const };
    const declared = scorePair({ ...a, conflictStyle: 'reflect' as const }, b);
    expect(declared.unavailable).not.toContain('communication');
    expect(declared.raw).toBeGreaterThan(base.raw);
  });

  it('astrologie : affinité séparée + blend ≤ 3 %, absente sans double opt-in', () => {
    const astroA = natalChart(new Date('1990-05-17T10:00:00Z'), 48.85, 2.35);
    const astroB = natalChart(new Date('1993-09-02T21:40:00Z'), 45.76, 4.83);
    const plain = scorePair(cold('a'), cold('b'));
    const oneSide = scorePair({ ...cold('a'), astro: astroA }, cold('b'));
    expect(oneSide.astro).toBeUndefined();
    expect(oneSide.raw).toBe(plain.raw);
    const both = scorePair({ ...cold('a'), astro: astroA }, { ...cold('b'), astro: astroB });
    expect(both.astro?.score).toBeGreaterThanOrEqual(0);
    expect(both.astro?.score).toBeLessThanOrEqual(100);
    expect(both.astro?.label).toMatch(/forte|harmonieuse|nuancée|tendue/);
    // |blend - scientifique| ≤ 0,03 · |astro - scientifique| ≤ 0,03.
    expect(Math.abs(both.raw - plain.raw)).toBeLessThanOrEqual(0.03 + 1e-9);
    // Jamais dans le breakdown ni dans les raisons.
    expect(both.breakdown).toEqual(plain.breakdown);
    expect(both.reasons).toEqual(plain.reasons);
  });

  it('confidence : bornes et profils complets', () => {
    expect(confidence(0.86, true, true)).toBeCloseTo(0.86, 10);
    expect(confidence(0.86, true, false)).toBeCloseTo(0.43, 10);
    expect(confidence(Number.NaN, false, false)).toBe(0);
  });
});
