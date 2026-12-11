import { describe, expect, it } from 'vitest';
import { toLoveFeatures } from '../../../src/modules/love/love.features';
import { candidateDto } from '../../../src/modules/love/love.ranking';
import type { LoveCandidateRow } from '../../../src/modules/love/love.retrieval';
import type { PairScore } from '../../../src/modules/love/love.types';

const score: PairScore = {
  ui: 80, p: 0.8, raw: 0.8, confidence: 0.5, reciprocity: 0.5, directedAB: 0.5, directedBA: 0.5,
  components: { values: null, goal: null, language: null, culture: null, interests: null, distance: null },
  breakdown: { values: 50, goals: 50, language: 50, culture: 50, interests: 50 },
  unavailable: [], reasons: [],
};

const row: LoveCandidateRow = {
  id: 'c1', name: 'Cand', username: 'cand', avatar: null, bio: null, location: null, country: 'FR',
  gender: 'female', birthdate: new Date('1998-01-01T00:00:00Z'), latitude: null, longitude: null,
  locationSharingEnabled: false, values: ["Famille d'abord", 'Liberté', 'Santé'], languages: ['fr'],
};

const viewer = toLoveFeatures({
  id: 'v1', values: ['family', 'freedom', 'respect'], languages: ['fr'],
  birthdate: new Date('1995-01-01T00:00:00Z'), latitude: null, longitude: null,
  locationSharingEnabled: false, gender: 'male', country: 'FR',
}, null);

describe('candidateDto', () => {
  it('compare les valeurs générales canonisées, pas les libellés bruts', () => {
    expect(candidateDto(row, score, viewer).sharedValues).toEqual(['family', 'freedom']);
  });

  it('avec features candidat explicites, les valeurs du questionnaire priment sur la ligne', () => {
    const candidate = toLoveFeatures({ ...row }, {
      goals: ['serious'], relationship: 'serious', values: ['respect', 'honesty', 'family'],
      lifestyle: ['travel', 'music', 'sport', 'cooking', 'reading'], distance: 'km25',
    });
    expect(candidateDto(row, score, viewer, candidate).sharedValues).toEqual(['respect', 'family']);
  });

  it('aucun champ sensible dans le DTO sérialisé', () => {
    const json = JSON.stringify(candidateDto(row, score, viewer));
    for (const key of ['ethnicity', 'region', 'village', 'residenceCountry', 'situation', 'occupation', 'diaspora', 'preference']) {
      expect(json).not.toContain(`"${key}"`);
    }
  });
});
