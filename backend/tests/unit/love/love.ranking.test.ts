import { describe, expect, it } from 'vitest';
import { loveTokens } from '../../../src/modules/love/love.breakdown';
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

  it('sans features explicites, le repli DTO inclut aussi les critères canonisés', () => {
    const withCriteria: LoveCandidateRow = { ...row, values: [], criteria: ['Respect mutuel', 'Projet familial'] };
    expect(candidateDto(withCriteria, score, viewer).sharedValues).toEqual(['respect', 'family']);
  });

  it('avec features candidat explicites, les valeurs du questionnaire priment sur la ligne', () => {
    const candidate = toLoveFeatures({ ...row }, {
      goals: ['serious'], relationship: 'serious', values: ['respect', 'honesty', 'family'],
      lifestyle: ['travel', 'music', 'sport', 'cooking', 'reading'], distance: 'km25',
    });
    expect(candidateDto(row, score, viewer, candidate).sharedValues).toEqual(['respect', 'family']);
  });

  it('pays masqué : le DTO garde null alors que les features internes portent le pays brut', () => {
    const hiddenRow: LoveCandidateRow = { ...row, country: null, internalCountry: 'FR' };
    expect(candidateDto(hiddenRow, score, viewer).country).toBeNull();
    expect(toLoveFeatures(hiddenRow, null).country).toBe('fr');
  });

  it('le pays n’entre jamais dans les jetons de redondance MMR', () => {
    const tokens = loveTokens(toLoveFeatures({ ...row, internalCountry: 'SN' }, null));
    expect(tokens.has('sn')).toBe(false);
    expect(tokens.has('fr')).toBe(true); // la langue parlée, elle, reste un jeton
    expect(tokens.has('family')).toBe(true);
  });

  it('distance en km seulement si les deux positions GPS sont partagées', () => {
    const viewerPos = toLoveFeatures({
      id: 'v1', values: [], languages: ['fr'], birthdate: new Date('1995-01-01T00:00:00Z'),
      latitude: 48.85, longitude: 2.35, locationSharingEnabled: true, gender: 'male', country: 'FR',
    }, null);
    const candidatePos = toLoveFeatures({
      ...row, latitude: 45.76, longitude: 4.83, locationSharingEnabled: true,
    }, null);
    const dto = candidateDto(row, score, viewerPos, candidatePos);
    expect(dto.distanceKm).toBeGreaterThan(380);
    expect(dto.distanceKm).toBeLessThan(400);
    expect(candidateDto(row, score, viewer).distanceKm).toBeUndefined();
  });

  it('langues en commun : intersection réelle des deux listes', () => {
    const candidate = toLoveFeatures({ ...row, languages: ['fr', 'wo'] }, null);
    expect(candidateDto(row, score, viewer, candidate).sharedLanguages).toEqual(['fr']);
    expect(candidateDto(row, score, viewer).sharedLanguages).toEqual([]);
  });

  it('pays d\'origine en commun seulement si pays égaux et libellé non masqué', () => {
    const candidate = toLoveFeatures({ ...row }, null);
    expect(candidateDto(row, score, viewer, candidate).sharedOrigin).toEqual({ country: 'FR' });
    const hiddenRow: LoveCandidateRow = { ...row, country: null, internalCountry: 'FR' };
    expect(candidateDto(hiddenRow, score, viewer, toLoveFeatures(hiddenRow, null)).sharedOrigin).toBeUndefined();
    const viewerDe = toLoveFeatures({ id: 'v2', values: [], languages: ['fr'], birthdate: new Date('1995-01-01T00:00:00Z'), latitude: null, longitude: null, locationSharingEnabled: false, gender: 'male', country: 'DE' }, null);
    expect(candidateDto(row, score, viewerDe, candidate).sharedOrigin).toBeUndefined();
  });

  it('origine complète en commun : région, ville et ethnie égales, valeurs originales affichées', () => {
    const viewerOrigin = toLoveFeatures({
      id: 'v1', values: [], languages: ['fr'], birthdate: new Date('1995-01-01T00:00:00Z'),
      latitude: null, longitude: null, locationSharingEnabled: false, gender: 'male', country: 'FR',
      ethnicity: 'wolof', region: 'thies', village: 'dakar',
    }, null);
    const candRow: LoveCandidateRow = { ...row, ethnicity: 'Wolof', region: 'Thiès', village: 'Dakar' };
    const candidate = toLoveFeatures(candRow, null);
    expect(candidateDto(candRow, score, viewerOrigin, candidate).sharedOrigin).toEqual({ country: 'FR', region: 'Thiès', city: 'Dakar', ethnicity: 'Wolof' });
    const otherRow: LoveCandidateRow = { ...row, ethnicity: 'Bambara', region: 'Kayes', village: 'Bamako' };
    expect(candidateDto(otherRow, score, viewerOrigin, toLoveFeatures(otherRow, null)).sharedOrigin).toEqual({ country: 'FR' });
  });

  it('aucun champ sensible dans le DTO sérialisé', () => {
    const json = JSON.stringify(candidateDto(row, score, viewer));
    for (const key of ['ethnicity', 'region', 'village', 'residenceCountry', 'situation', 'occupation', 'diaspora', 'preference']) {
      expect(json).not.toContain(`"${key}"`);
    }
  });
});
