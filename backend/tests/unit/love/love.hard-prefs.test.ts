import { describe, expect, it } from 'vitest';
import { respectsHardPreferences, type HardPrefRow } from '../../../src/modules/love/love.hard-prefs';
import type { LoveFeatures } from '../../../src/modules/love/love.types';

const viewer = (over: Partial<LoveFeatures> = {}): LoveFeatures => ({
  id: 'a', values: [], hardValues: [], lifestyle: [], languages: [], goal: null,
  intercultural: false, radiusKm: null, position: null, completed: true, age: 30,
  gender: null, country: null, ...over,
});
const row = (over: Partial<HardPrefRow> = {}): HardPrefRow => ({
  age: 25, gender: 'female', country: 'fr', position: null, ...over,
});

describe('préférences dures (fail-closed)', () => {
  it('âge null ou mineur rejeté des deux côtés', () => {
    expect(respectsHardPreferences(viewer(), row({ age: null }), [], null)).toBe(false);
    expect(respectsHardPreferences(viewer(), row({ age: 17 }), [], null)).toBe(false);
    expect(respectsHardPreferences(viewer({ age: null }), row(), [], null)).toBe(false);
  });

  it('critères explicites âge/genre/pays appliqués, pays masqué rejeté', () => {
    expect(respectsHardPreferences(viewer(), row(), [], null, { ageMin: 30 })).toBe(false);
    expect(respectsHardPreferences(viewer(), row(), [], null, { genders: ['male'] })).toBe(false);
    expect(respectsHardPreferences(viewer(), row({ country: null }), [], null, { countries: ['FR'] })).toBe(false);
    expect(respectsHardPreferences(viewer(), row(), [], null, { countries: ['FR'] })).toBe(true);
  });

  it('conflit de valeurs dures rejeté dans les deux sens', () => {
    expect(respectsHardPreferences(viewer({ hardValues: ['fidelity'] }), row(), ['freedom'], null)).toBe(false);
    expect(respectsHardPreferences(viewer({ hardValues: ['freedom'] }), row(), ['fidelity'], null)).toBe(false);
    expect(respectsHardPreferences(viewer({ hardValues: ['respect'] }), row(), ['freedom'], null)).toBe(true);
  });

  it('IA-proof : relationshipGoal et keywords ne sont jamais des hard gates', () => {
    const v = viewer({ goal: 'serious' });
    expect(respectsHardPreferences(v, row(), [], null, { relationshipGoal: 'casual' })).toBe(true);
    expect(respectsHardPreferences(v, row(), [], null, { keywords: ['musique'] })).toBe(true);
    expect(respectsHardPreferences(v, row(), [], null, { relationshipGoal: 'casual', keywords: ['musique'] })).toBe(true);
  });

  it('distance bilatérale : rayon du viewer et du candidat, coords requises', () => {
    const b = row({ position: { latitude: 0, longitude: 2 } }); // ≈ 222 km
    expect(respectsHardPreferences(viewer({ position: { latitude: 0, longitude: 0 }, radiusKm: 10 }), b, [], null)).toBe(false);
    const aLarge = viewer({ position: { latitude: 0, longitude: 0 }, radiusKm: 500 });
    expect(respectsHardPreferences(aLarge, b, [], 100)).toBe(false); // rayon candidat trop court
    expect(respectsHardPreferences(aLarge, b, [], 500)).toBe(true);
    expect(respectsHardPreferences(aLarge, row(), [], 1)).toBe(true);
  });
});
