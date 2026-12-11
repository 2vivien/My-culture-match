import { describe, expect, it } from 'vitest';
import { normalized, toLoveFeatures, withSearchGoal, withSearchRadius, type LoveFeatureSource } from '../../../src/modules/love/love.features';

const source = (over: Partial<LoveFeatureSource> = {}): LoveFeatureSource => ({
  id: 'u1', values: ['respect', 'spirituality'], languages: ['fr'], birthdate: new Date('1995-01-01T00:00:00Z'),
  latitude: 48.85, longitude: 2.35, locationSharingEnabled: false, gender: 'female', country: 'FR', ...over,
});

const answers = {
  goals: ['serious'], relationship: 'serious', values: ['respect', 'honesty', 'family'],
  lifestyle: ['travel', 'music', 'sport', 'cooking', 'reading'], distance: 'km25',
};

describe('projection sûre des features', () => {
  it('normalise sans diacritiques et exclut spiritualité', () => {
    expect(normalized('Honnêteté')).toBe('honnetete');
    expect(toLoveFeatures(source(), null).values).toEqual(['respect']);
  });

  it('aucun champ sensible ne sort de la projection', () => {
    const out = toLoveFeatures(source(), answers);
    for (const key of ['ethnicity', 'region', 'residenceCountry', 'residenceRegion', 'residenceCity', 'situation', 'relationshipStatus']) {
      expect(Object.keys(out)).not.toContain(key);
    }
  });

  it('sans questionnaire : pas de hard/lifestyle/goal/rayon, position désactivée', () => {
    const out = toLoveFeatures(source(), null);
    expect(out.hardValues).toEqual([]);
    expect(out.lifestyle).toEqual([]);
    expect(out.goal).toBeNull();
    expect(out.radiusKm).toBeNull();
    expect(out.position).toBeNull();
    expect(out.completed).toBe(false);
  });

  it('avec questionnaire : goal, rayon 25 km, valeurs dures et position opt-in', () => {
    const out = toLoveFeatures(source({ locationSharingEnabled: true }), answers);
    expect(out.goal).toBe('serious');
    expect(out.radiusKm).toBe(25);
    expect(out.hardValues).toEqual(['respect', 'honesty', 'family']);
    expect(out.completed).toBe(true);
    expect(out.position).toEqual({ latitude: 48.85, longitude: 2.35 });
  });

  it('lit valuesHard/valuesSoft du profil quand ils sont déclarés', () => {
    const out = toLoveFeatures(source(), {
      ...answers, valuesHard: ['honesty'], valuesSoft: ['respect', 'family'],
    });
    expect(out.hardValues).toEqual(['honesty']);
    expect(out.softValues).toEqual(['respect', 'family']);
    // La valeur dure reste dans l’union des valeurs (les poids W_HARD sont inchangés).
    expect(out.values).toEqual(['respect', 'honesty', 'family']);
  });

  it('rétrocompat : sans qualification, toutes les valeurs restent dures', () => {
    const out = toLoveFeatures(source(), answers);
    expect(out.hardValues).toEqual(['respect', 'honesty', 'family']);
    expect(out.softValues).toBeUndefined();
  });

  it('le rayon de la requête prime sur celui du profil', () => {
    const out = toLoveFeatures(source(), answers);
    expect(withSearchRadius(out, 100).radiusKm).toBe(100);
    expect(withSearchRadius(out, 0).radiusKm).toBe(25);
  });

  it('goals Q1 projetés tels quels, sans questionnaire = liste vide (rétrocompat)', () => {
    expect(toLoveFeatures(source(), answers).goals).toEqual(['serious']);
    expect(toLoveFeatures(source(), { ...answers, goals: ['progressive', 'intercultural'] }).goals).toEqual(['progressive', 'intercultural']);
    expect(toLoveFeatures(source(), null).goals).toEqual([]);
  });

  it('l’objectif explicite de la demande prime sur celui du profil, côté demandeur', () => {
    const out = toLoveFeatures(source(), answers); // profil serious
    expect(withSearchGoal(out, 'casual').goal).toBe('casual');
    expect(withSearchGoal(out, 'open').goal).toBe('open');
    expect(withSearchGoal(out, undefined).goal).toBe('serious');
    expect(withSearchGoal(out, 'friendship').goal).toBe('serious');
  });
});
