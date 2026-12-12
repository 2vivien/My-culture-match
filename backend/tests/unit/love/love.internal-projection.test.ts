import { describe, expect, it } from 'vitest';
import { toLoveFeatures, type LoveFeatureSource } from '../../../src/modules/love/love.features';
import { candidateDto } from '../../../src/modules/love/love.ranking';
import type { LoveCandidateRow } from '../../../src/modules/love/love.retrieval';
import { scorePair } from '../../../src/modules/love/love.reciprocity';
import type { PairScore } from '../../../src/modules/love/love.types';

/**
 * Projection interne V2 : le pays brut et le contexte déclaré normalisé
 * (origine/résidence/situation) peuvent vivre EN INTERNE dans les features,
 * mais rien de sensible ne doit fuir dans le DTO ni le PairScore. Les autres
 * champs sentinelles (situationDetails, roots, preference, familyQuiz,
 * seeking, occupation, détection IP) ne doivent même pas être projetés.
 */
const sensitive: Record<string, unknown> = {
  ethnicity: 'SENTINEL_ETH', region: 'SENTINEL_REG', village: 'SENTINEL_VIL',
  roots: { country: 'SENTINEL_ROOTS' },
  residenceCountry: 'SENTINEL_RC', residenceRegion: 'SENTINEL_RR', residenceCity: 'SENTINEL_RCI',
  residenceSource: 'ip', residenceDetectedAt: 'SENTINEL_RD',
  situation: 'SENTINEL_SIT', situationDetails: { partnerName: 'SENTINEL_PARTNER', partnerSince: '2000-01-01' },
  preference: 'SENTINEL_PREF', familyQuiz: 'SENTINEL_FQ', seeking: 'SENTINEL_SEEK',
  occupation: { domain: 'SENTINEL_OCC', title: 'SENTINEL_TITLE' },
};
const sensitiveKeys = Object.keys(sensitive);

const baseSource: LoveFeatureSource = {
  id: 'u1', values: ['respect'], languages: ['fr'], birthdate: new Date('1995-01-01T00:00:00Z'),
  latitude: null, longitude: null, locationSharingEnabled: false, gender: 'female', country: 'FR',
};

const score: PairScore = {
  ui: 80, p: 0.8, raw: 0.8, confidence: 0.5, reciprocity: 0.5, directedAB: 0.5, directedBA: 0.5,
  components: { values: null, goal: null, language: null, culture: null, interests: null, distance: null },
  breakdown: { values: 50, goals: 50, language: 50, culture: 50, interests: 50 },
  unavailable: [], reasons: [],
};

describe('projection interne Love V2 (assertions négatives)', () => {
  it('contexte déclaré interne seul sort de toLoveFeatures ; le reste jamais projeté', () => {
    const dirty: LoveFeatureSource & Record<string, unknown> = { ...baseSource, ...sensitive };
    const features = toLoveFeatures(dirty, null);
    for (const key of sensitiveKeys) expect(Object.keys(features)).not.toContain(key);
    const json = JSON.stringify(features);
    // Internes assumés (normalisés) : origine + résidence + situation déclarées.
    for (const v of ['sentinel_eth', 'sentinel_reg', 'sentinel_vil', 'sentinel_rc', 'sentinel_rr', 'sentinel_rci', 'sentinel_sit']) {
      expect(json).toContain(v);
    }
    expect(features.declaredContext?.residenceSource).toBe('ip');
    // Jamais projetés : tiers, roots, préférences brutes, profession, détection.
    for (const v of ['SENTINEL_ROOTS', 'SENTINEL_PARTNER', 'SENTINEL_PREF', 'SENTINEL_FQ', 'SENTINEL_SEEK', 'SENTINEL_OCC', 'sentinel_rd']) {
      expect(json).not.toContain(v);
    }
    expect(json).not.toContain('"situationDetails"');
    expect(json).not.toContain('"partnerName"');
    // Exception interne assumée : le pays brut (pour quota/critère explicite).
    expect(features.country).toBe('fr');
  });

  it('aucun champ sensible ne fuite dans le DTO candidat sérialisé', () => {
    const dirtyRow: LoveCandidateRow & Record<string, unknown> = {
      id: 'c1', name: 'Cand', username: 'cand', avatar: null, bio: null, location: null,
      country: null, internalCountry: 'SN', gender: 'female',
      birthdate: new Date('1998-01-01T00:00:00Z'), latitude: null, longitude: null,
      locationSharingEnabled: false, values: ['respect'], languages: ['fr'],
      ...sensitive,
    };
    const viewer = toLoveFeatures({ ...baseSource, id: 'v1', gender: 'male' }, null);
    const dto = candidateDto(dirtyRow, score, viewer);
    const json = JSON.stringify(dto);
    for (const key of sensitiveKeys) expect(json).not.toContain(`"${key}"`);
    expect(json).not.toContain('SENTINEL');
    // Le pays masqué reste masqué dans le DTO, alors que les features portent le brut.
    expect(dto.country).toBeNull();
    expect(toLoveFeatures(dirtyRow, null).country).toBe('sn');
    expect(toLoveFeatures(dirtyRow, null).declaredContext?.ethnicity).toBe('sentinel_eth');
  });

  it('aucun champ sensible n’apparait dans un PairScore (breakdown/reasons inclus)', () => {
    const dirtyA: LoveFeatureSource & Record<string, unknown> = { ...baseSource, ...sensitive };
    const dirtyB: LoveFeatureSource & Record<string, unknown> = { ...baseSource, id: 'u2', ...sensitive };
    const pair = scorePair(toLoveFeatures(dirtyA, null), toLoveFeatures(dirtyB, null));
    const json = JSON.stringify(pair);
    expect(json).not.toContain('SENTINEL');
    for (const key of sensitiveKeys) expect(json).not.toContain(`"${key}"`);
  });
});
