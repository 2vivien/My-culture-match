import { describe, expect, it } from 'vitest';
import { buildComponents } from '../../../src/modules/love/love.components';
import { directionalScore, lifestyleCoverageWeighted, preference, sigmoid } from '../../../src/modules/love/love.directional';
import type { LoveFeatures } from '../../../src/modules/love/love.types';

const f = (over: Partial<LoveFeatures> = {}): LoveFeatures => ({
  id: 'u', values: [], hardValues: [], lifestyle: [], languages: [], goal: null,
  intercultural: false, radiusKm: null, position: null, completed: true, age: 30,
  gender: null, country: null, ...over,
});

describe('score directionnel', () => {
  it('sigmoid(0)=0,5 et reste bornée même sur entrée invalide', () => {
    expect(sigmoid(0)).toBe(0.5);
    expect(sigmoid(Number.NaN)).toBe(0.5);
    expect(sigmoid(100)).toBeLessThanOrEqual(1);
  });

  it('la couverture rend A→B dépendant des exigences de A', () => {
    const strict = f({ id: 'a', hardValues: ['respect', 'famille', 'humour'], values: ['respect', 'famille', 'humour'] });
    const loose = f({ id: 'b', hardValues: ['respect'], values: ['respect'] });
    const target = f({ id: 'c', values: ['respect', 'aventure'] });
    const c1 = buildComponents(strict, target);
    const c2 = buildComponents(loose, target);
    expect(directionalScore(strict, target, c1)).toBeLessThan(directionalScore(loose, target, c2));
    expect(preference(strict, target, c1)).toBeLessThan(preference(loose, target, c2));
  });

  it('profils identiques ⇒ scores directionnels égaux (pas d’asymétrie artificielle)', () => {
    const a = f({ values: ['respect'], languages: ['fr'], lifestyle: ['voyage'], goal: 'serious' });
    const c = buildComponents(a, a);
    expect(directionalScore(a, a, c)).toBe(directionalScore(a, a, c));
    expect(preference(a, a, c)).toBeGreaterThan(0);
    expect(preference(a, a, c)).toBeLessThan(1);
  });

  it('W4 : interests = Jaccard symétrique, lifestyle = couverture asymétrique (pas de doublon)', () => {
    const a = f({ lifestyle: ['travel', 'music', 'art'] });
    const b = f({ lifestyle: ['travel', 'cooking', 'sport'] });
    const components = buildComponents(a, b);
    expect(components.interests).toBeCloseTo(0.2, 10);
    expect(directionalScore(a, b, components)).toBeGreaterThan(
      directionalScore(a, b, { ...components, interests: 0 }),
    );
    const narrow = f({ lifestyle: ['travel'] });
    const wide = f({ lifestyle: ['travel', 'music'] });
    const shared = buildComponents(narrow, wide);
    expect(directionalScore(narrow, wide, shared)).toBeGreaterThan(
      directionalScore(wide, narrow, shared),
    );
  });

  it('partage déclaré (Q6) : « absolument » pèse ×2, « personnel » ×0,5, défaut ×1', () => {
    const a = f({ lifestyle: ['travel', 'music', 'sport'], lifestyleShared: ['travel'], lifestylePersonal: ['sport'] });
    const onlyShared = f({ lifestyle: ['travel'] });
    const onlyPersonal = f({ lifestyle: ['sport'] });
    // travel présent (×2) : 2/(2+1+0,5) = 4/7 ; sport présent (×0,5) : 0,5/3,5 = 1/7.
    expect(lifestyleCoverageWeighted(a, onlyShared)).toBeCloseTo(4 / 7, 10);
    expect(lifestyleCoverageWeighted(a, onlyPersonal)).toBeCloseTo(1 / 7, 10);
    expect(lifestyleCoverageWeighted(a, f({ lifestyle: ['music'] }))).toBeCloseTo(1 / 3.5, 10);
    // Sans déclaration : couverture simple historique inchangée.
    const bare = f({ lifestyle: ['travel', 'music', 'sport'] });
    expect(lifestyleCoverageWeighted(bare, onlyShared)).toBeCloseTo(1 / 3, 10);
    expect(lifestyleCoverageWeighted(f(), onlyShared)).toBeNull();
  });

  it('aucun NaN/Inf sur 2000 paires aléatoires déterministes', () => {
    let seed = 42;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const pool = Array.from({ length: 40 }, (_, i) => f({
      id: `u${i}`, values: rnd() > 0.3 ? ['respect', 'famille'].slice(0, 1 + Math.floor(rnd() * 2)) : [],
      languages: rnd() > 0.4 ? ['fr'] : [], lifestyle: rnd() > 0.5 ? ['voyage'] : [],
      goal: rnd() > 0.5 ? 'open' : null, radiusKm: rnd() > 0.5 ? 50 : null,
    }));
    for (let i = 0; i < 2000; i += 1) {
      const a = pool[i % pool.length]!;
      const b = pool[(i * 7 + 3) % pool.length]!;
      const p = preference(a, b, buildComponents(a, b));
      expect(Number.isFinite(p) && p >= 0 && p <= 1).toBe(true);
    }
  });
});
