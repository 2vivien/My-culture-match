import { describe, expect, it } from 'vitest';
import { loveProfileSchema, profileSearchDefaults, matchingSignals, sensitiveCategoriesInProfile } from '../../../src/modules/love/love.profile';

const valid = {
  goals: ['serious'],
  relationship: 'serious',
  values: ['respect', 'honesty', 'family'],
  lifestyle: ['travel', 'music', 'sport', 'cooking', 'reading'],
  distance: 'km50',
  understood: 'Quand on prend le temps de m’écouter.',
} as const;

describe('loveProfileSchema', () => {
  it('accepte un questionnaire complet', () => {
    expect(loveProfileSchema.safeParse(valid).success).toBe(true);
  });

  it('la question libre est facultative', () => {
    const { understood: _omit, ...rest } = valid;
    expect(loveProfileSchema.safeParse(rest).success).toBe(true);
  });

  it('exige 3 à 5 valeurs et 5 à 8 centres d’intérêt', () => {
    expect(loveProfileSchema.safeParse({ ...valid, values: ['respect', 'honesty'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, values: ['respect', 'honesty', 'family', 'humor', 'freedom', 'ambition'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, lifestyle: ['travel', 'music'] }).success).toBe(false);
  });

  it('refuse les doublons, les valeurs hors vocabulaire et les champs inconnus', () => {
    expect(loveProfileSchema.safeParse({ ...valid, values: ['respect', 'respect', 'honesty'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, values: ['respect', 'honesty', 'astrologie'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, religion: 'x' }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, suggestions: { goals: ['serious'] } }).success).toBe(false);
  });

  it('limite la réponse libre à 500 caractères', () => {
    expect(loveProfileSchema.safeParse({ ...valid, understood: 'a'.repeat(501) }).success).toBe(false);
  });

  it('accepte valuesHard/valuesSoft optionnels et les restaure à l’identique', () => {
    const extended = { ...valid, valuesHard: ['respect', 'family'], valuesSoft: ['honesty'] };
    const parsed = loveProfileSchema.parse(extended);
    expect(parsed.valuesHard).toEqual(['respect', 'family']);
    expect(parsed.valuesSoft).toEqual(['honesty']);
    expect(loveProfileSchema.safeParse(parsed).success).toBe(true);
  });

  it('rejette un sous-ensemble hors valeurs déclarées ou chevauchant', () => {
    expect(loveProfileSchema.safeParse({ ...valid, valuesHard: ['humor'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, valuesHard: ['respect'], valuesSoft: ['respect'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, valuesHard: ['respect', 'respect'] }).success).toBe(false);
  });

  it('accepte partage des centres d’intérêt, communication et désaccord déclarés', () => {
    const ext = {
      ...valid, lifestyleShared: ['travel'], lifestylePersonal: ['reading'],
      communication: 'daily', conflictStyle: 'reflect',
      astrology: { enabled: true, birthTime: '08:30', birthLatitude: 48.85, birthLongitude: 2.35, birthPlaceLabel: 'Paris' },
    };
    expect(loveProfileSchema.safeParse(ext).success).toBe(true);
  });

  it('rejette partage hors intérêts déclarés, chevauchement et incohérences astro', () => {
    expect(loveProfileSchema.safeParse({ ...valid, lifestyleShared: ['art'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, lifestyleShared: ['travel'], lifestylePersonal: ['travel'] }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, communication: 'parfois' }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, conflictStyle: 'toujours' }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, astrology: { enabled: true, birthTime: '25:00' } }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, astrology: { enabled: true, birthLatitude: 48.85 } }).success).toBe(false);
    expect(loveProfileSchema.safeParse({ ...valid, astrology: { enabled: true, birthLatitude: 120, birthLongitude: 0 } }).success).toBe(false);
  });
});

describe('profileSearchDefaults', () => {
  const parse = (over: object) => loveProfileSchema.parse({ ...valid, ...over });

  it('traduit l’objectif relationnel en critère de recherche', () => {
    expect(profileSearchDefaults(parse({ relationship: 'serious' })).relationshipGoal).toBe('serious');
    expect(profileSearchDefaults(parse({ relationship: 'casual' })).relationshipGoal).toBe('casual');
    expect(profileSearchDefaults(parse({ relationship: 'slow' })).relationshipGoal).toBe('open');
    expect(profileSearchDefaults(parse({ relationship: 'unsure' })).relationshipGoal).toBe('open');
  });

  it('convertit la distance en km, et n’en pose aucune pour pays / international', () => {
    expect(profileSearchDefaults(parse({ distance: 'km25' })).distanceKm).toBe(25);
    expect(profileSearchDefaults(parse({ distance: 'country' })).distanceKm).toBeUndefined();
    expect(profileSearchDefaults(parse({ distance: 'international' }))).not.toHaveProperty('distanceKm');
  });
});

describe('garde-fous du profil (matchingSignals)', () => {
  const base = loveProfileSchema.parse(valid);

  it('n’expose jamais la réponse libre au moteur de classement', () => {
    expect(matchingSignals(base)).not.toHaveProperty('understood');
  });

  it('retire la valeur « spirituality » des signaux de matching', () => {
    const s = matchingSignals({ ...base, values: ['respect', 'spirituality', 'family'] });
    expect(s.values).toEqual(['respect', 'family']);
  });

  it('expose partage, communication et désaccord déclarés (jamais l’astrologie)', () => {
    const s = matchingSignals({ ...base, lifestyleShared: ['travel'], lifestylePersonal: ['reading'], communication: 'weekly', conflictStyle: 'written', astrology: { enabled: true } });
    expect(s.lifestyleShared).toEqual(['travel']);
    expect(s.lifestylePersonal).toEqual(['reading']);
    expect(s.communication).toBe('weekly');
    expect(s.conflictStyle).toBe('written');
    expect(s).not.toHaveProperty('astrology');
    expect(matchingSignals(base)).not.toHaveProperty('communication');
  });

  it('expose valuesHard/valuesSoft sans les confondre avec values', () => {
    const s = matchingSignals({ ...base, valuesHard: ['respect'], valuesSoft: ['honesty', 'family'] });
    expect(s.hardValues).toEqual(['respect']);
    expect(s.softValues).toEqual(['honesty', 'family']);
    expect(s.values).toEqual(base.values);
    expect(matchingSignals(base)).not.toHaveProperty('hardValues');
  });

  it('signale les catégories sensibles évoquées, sans doublon', () => {
    expect(sensitiveCategoriesInProfile(base)).toEqual([]);
    const cats = sensitiveCategoriesInProfile({ ...base, values: ['respect', 'spirituality', 'family'], understood: 'Quelqu’un de musulman et sans handicap' });
    expect(cats).toEqual(expect.arrayContaining(['religion', 'santé']));
    expect(new Set(cats).size).toBe(cats.length);
  });
});
