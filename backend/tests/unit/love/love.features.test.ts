import { describe, expect, it } from 'vitest';
import { normalized, toLoveFeatures, withSearchGoal, withSearchPreferences, withSearchRadius, type LoveFeatureSource } from '../../../src/modules/love/love.features';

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

  it('sans questionnaire : les libellés généraux équivalents deviennent des codes, sans hardValues', () => {
    const out = toLoveFeatures(source({ values: ["Famille d'abord", 'Liberté', 'Santé', 'Communication'] }), null);
    expect(out.values).toEqual(['family', 'freedom', 'communication']);
    expect(out.hardValues).toEqual([]);
    expect(out.softValues).toBeUndefined();
  });

  it('sans questionnaire : les critères essentiels généraux entrent en repli souple, jamais en dur', () => {
    const out = toLoveFeatures(source({ values: [], criteria: ['Humour', 'Projet familial', 'Stabilité financière'] }), null);
    expect(out.values).toEqual(['humor', 'family']);
    expect(out.hardValues).toEqual([]);
    // Avec questionnaire, les critères généraux sont ignorés (les réponses Love priment).
    const withProfile = toLoveFeatures(source({ values: ['Liberté'], criteria: ['Humour'] }), answers);
    expect(withProfile.values).toEqual(['respect', 'honesty', 'family']);
  });

  it('aucun champ sensible ne sort de la projection', () => {
    const out = toLoveFeatures(source(), answers);
    for (const key of ['ethnicity', 'region', 'residenceCountry', 'residenceRegion', 'residenceCity', 'situation', 'relationshipStatus']) {
      expect(Object.keys(out)).not.toContain(key);
    }
  });

  it('pays interne : le pays brut masqué à l’affichage reste disponible au moteur', () => {
    expect(toLoveFeatures(source({ country: null, internalCountry: 'FR' }), null).country).toBe('fr');
    // `internalCountry` explicitement null = aucun pays interne (pas de repli sur le pays affiché).
    expect(toLoveFeatures(source({ country: 'FR', internalCountry: null }), null).country).toBeNull();
    // Fixtures anciennes sans internalCountry : repli sur country.
    expect(toLoveFeatures(source({ country: 'FR' }), null).country).toBe('fr');
  });

  it('contexte déclaré interne : normalisé en égalité stricte, absent si aucun champ', () => {
    const out = toLoveFeatures(source({
      ethnicity: '  Wolof ', region: 'Thiès', village: '',
      residenceCountry: 'SN', residenceRegion: null, residenceCity: 'Dakar',
      residenceSource: 'user', situation: 'celibataire',
    }), null);
    expect(out.declaredContext).toEqual({
      ethnicity: 'wolof', region: 'thies', village: null,
      residenceCountry: 'sn', residenceRegion: null, residenceCity: 'dakar',
      residenceSource: 'user', situation: 'celibataire',
    });
    // Aucun champ déclaré → pas de clé (rétrocompat fixtures).
    expect(toLoveFeatures(source(), null).declaredContext).toBeUndefined();
    // situationDetails (données de tiers) n'est jamais lu, même présent sur la source.
    const dirty = { ...source({ ethnicity: 'Wolof' }), situationDetails: { partnerName: 'X' } };
    expect(JSON.stringify(toLoveFeatures(dirty, null))).not.toContain('"partnerName"');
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

  it('projette partage, communication et désaccord déclarés', () => {
    const out = toLoveFeatures(source(), {
      ...answers, lifestyleShared: ['travel'], lifestylePersonal: ['reading'],
      communication: 'daily', conflictStyle: 'immediate',
    });
    expect(out.lifestyleShared).toEqual(['travel']);
    expect(out.lifestylePersonal).toEqual(['reading']);
    expect(out.communication).toBe('daily');
    expect(out.conflictStyle).toBe('immediate');
    const bare = toLoveFeatures(source(), answers);
    expect(bare.communication).toBeUndefined();
  });

  it('astrologie : thème calculé depuis la seule date de naissance, sans aucune question', () => {
    // Aucun champ astrology dans le profil : le moteur calcule quand même (date seule, midi UTC).
    const fromDate = toLoveFeatures(source(), answers);
    expect(fromDate.astro).not.toBeNull();
    expect(fromDate.astro?.ascendant).toBeNull();
    expect(fromDate.astro?.planets.sun.sign).toBeDefined();
    // Ancienne heure/lieu déjà stockés : honorés (ascendant calculé).
    const legacy = toLoveFeatures(source(), {
      ...answers, astrology: { enabled: true, birthTime: '08:30', birthLatitude: 48.85, birthLongitude: 2.35 },
    });
    expect(legacy.astro?.ascendant).not.toBeNull();
    // Ancien refus explicite stocké : respecté.
    const off = toLoveFeatures(source(), { ...answers, astrology: { enabled: false } });
    expect(off.astro).toBeNull();
    // Sans date de naissance : jamais de thème inventé.
    const noDate = toLoveFeatures(source({ birthdate: null }), answers);
    expect(noDate.astro).toBeNull();
  });

  it('les préférences déclarées de la demande priment côté demandeur', () => {
    const out = toLoveFeatures(source(), { ...answers, communication: 'weekly', conflictStyle: 'distance' });
    expect(withSearchPreferences(out, { communication: 'daily' }).communication).toBe('daily');
    expect(withSearchPreferences(out, {}).communication).toBe('weekly');
    expect(withSearchPreferences(out, { conflictStyle: 'written' }).conflictStyle).toBe('written');
  });

  it('l’objectif explicite de la demande prime sur celui du profil, côté demandeur', () => {
    const out = toLoveFeatures(source(), answers); // profil serious
    expect(withSearchGoal(out, 'casual').goal).toBe('casual');
    expect(withSearchGoal(out, 'open').goal).toBe('open');
    expect(withSearchGoal(out, undefined).goal).toBe('serious');
    expect(withSearchGoal(out, 'friendship').goal).toBe('serious');
  });
});
