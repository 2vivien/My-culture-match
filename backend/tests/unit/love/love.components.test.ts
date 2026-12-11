import { describe, expect, it } from 'vitest';
import {
  buildComponents, culturalScore, distanceScore, goalMatrix, goalsScore,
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

  it('objectifs Q1 (#334) : max(rythme Q2, Jaccard goals), chaque lecture seule suffit', () => {
    // Rythme seul (pas de goals déclarés) : matrice historique inchangée.
    expect(goalsScore(features({ goal: 'serious' }), features({ goal: 'casual' }))).toBe(0.25);
    // Contexte Q1 seul (pas de rythme) : Jaccard des listes déclarées.
    expect(goalsScore(features({ goals: ['serious'] }), features({ goals: ['serious'] }))).toBe(1);
    expect(goalsScore(features({ goals: ['serious', 'open'] }), features({ goals: ['serious'] }))).toBe(0.5);
    // Les deux lectures : la plus favorable l'emporte, dans les deux sens.
    expect(goalsScore(features({ goal: 'serious', goals: ['open'] }), features({ goal: 'casual', goals: ['open'] }))).toBe(1);
    expect(goalsScore(features({ goal: 'serious', goals: ['serious'] }), features({ goal: 'serious', goals: ['progressive'] }))).toBe(1);
    // progressive est un objectif distinct de open : aucun rapprochement arbitraire.
    expect(goalsScore(features({ goals: ['progressive'] }), features({ goals: ['open'] }))).toBe(0);
    // Bonus interculturel du rythme conservé, même si les contextes Q1 ne se recoupent pas.
    expect(goalsScore(
      features({ goal: 'serious', intercultural: true, goals: ['intercultural'] }),
      features({ goal: 'casual', intercultural: true, goals: ['serious'] }),
    )).toBeCloseTo(0.35, 12);
    // Les deux lectures absentes : composante indisponible.
    expect(goalsScore(features(), features())).toBeNull();
    expect(buildComponents(features({ goals: ['progressive'] }), features({ goals: ['progressive'] })).goal).toBe(1);
  });

  it('langue commune = signal fort même si l’autre est multilingue ; sans partage = 0,5 neutre', () => {
    // Doc 06 §4 : une langue commune suffit — pas de pénalité Jaccard pour le multilingue.
    expect(languageScore(['fr'], ['fr', 'en', 'wolof', 'es', 'ar'])).toBe(1);
    expect(languageScore(['fr', 'en'], ['en', 'es'])).toBe(1);
    expect(languageScore(['fr'], ['fr'])).toBe(1);
    expect(languageScore(['fr'], ['en'])).toBe(0.5);
    expect(languageScore([], ['fr'])).toBeNull();
    expect(languageScore(['fr'], [])).toBeNull();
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
    // Aucune valeur déclarée d'un côté : indisponible (null), pas un échec à 0.
    expect(valuesScore(features({ values: ['respect'] }), features())).toBeNull();
    expect(valuesScore(features(), features({ values: ['respect'] }))).toBeNull();
    expect(buildComponents(features({ values: ['respect'] }), features()).values).toBeNull();
  });

  it('composantes et breakdown finies : indisponible = 50', () => {
    const c = buildComponents(features(), features());
    for (const v of Object.values(c)) expect(v === null || Number.isFinite(v)).toBe(true);
    expect(toBreakdown({ values: null, goal: 1, language: null, culture: null, interests: null }))
      .toEqual({ values: 50, goals: 100, language: 50, culture: 50, interests: 50 });
  });
});
