import { describe, expect, it } from 'vitest';
import { hardReject, toSafeFeatures, type EligibilityInput, type Rejection } from '../../../src/modules/follows/follow-suggestion.eligibility';
import type { CandidateExtras, SuggestionRow } from '../../../src/modules/follows/follow-suggestion.types';

const everyone = { discovery: 'everyone', request: 'everyone', profile: 'everyone' };
const flags = { friend: false, fof: false, nearby: false };

function input(overrides: Partial<EligibilityInput> = {}): EligibilityInput {
  return {
    viewerId: 'me', candidateId: 'other', viewerBanned: false, candidateBanned: false,
    existingPair: false, blocked: false, dismissed: false, candidateAge: 25,
    profileCompleted: true, visibility: everyone, flags, ...overrides,
  };
}

describe('hardReject — ordre exact des filtres', () => {
  type CaseData = Omit<Partial<EligibilityInput>, 'visibility'> & { visibility?: Partial<typeof everyone> };
  const cases: Array<{ reason: Rejection; data: CaseData }> = [
    { reason: 'self', data: { candidateId: 'me' } },
    { reason: 'existing', data: { existingPair: true } },
    { reason: 'blocked', data: { blocked: true } },
    { reason: 'dismissed', data: { dismissed: true } },
    { reason: 'banned', data: { candidateBanned: true } },
    { reason: 'discovery', data: { visibility: { discovery: 'nobody' } } },
    { reason: 'request', data: { visibility: { request: 'nobody' } } },
    { reason: 'profile', data: { visibility: { profile: 'nobody' } } },
    { reason: 'age', data: { candidateAge: 15 } },
    { reason: 'incomplete', data: { profileCompleted: false } },
  ];

  it('accepte un profil éligible', () => {
    expect(hardReject(input())).toBeNull();
  });

  it('applique chaque filtre isolément', () => {
    for (const testCase of cases) {
      expect(hardReject(input({ ...testCase.data, visibility: { ...everyone, ...testCase.data.visibility } }))).toBe(testCase.reason);
    }
  });

  it('renvoie TOUJOURS le premier filtre en échec', () => {
    for (let index = 0; index < cases.length - 1; index += 1) {
      const earlier = cases[index]!;
      const later = cases[index + 1]!;
      const data = {
        ...earlier.data, ...later.data,
        visibility: { ...everyone, ...earlier.data.visibility, ...later.data.visibility },
      };
      expect(hardReject(input(data))).toBe(earlier.reason);
    }
  });

  it('rejette un candidat sans âge connu (fail-closed) et n’utilise pas la géo comme filtre', () => {
    expect(hardReject(input({ candidateAge: null }))).toBe('age');
    expect(hardReject(input({ flags: { ...flags, nearby: false } }))).toBeNull();
  });

  it('rejette un lecteur banni et une demande refusée', () => {
    expect(hardReject(input({ viewerBanned: true }))).toBe('banned');
    expect(hardReject(input({ visibility: { ...everyone, request: 'nobody' } }))).toBe('request');
  });
});

describe('toSafeFeatures', () => {
  const row: SuggestionRow = {
    id: 'u1', name: 'Amina', username: 'amina', avatar: null, isPrivate: false,
    values: ['paix'], criteria: null, languages: ['fr'], intention: 'friendship',
    seeking: 'friendship', preference: 'cid', diaspora: null, familyQuiz: null,
    bio: 'bonjour', country: 'CI', location: 'Abidjan',
    followersCount: 42, lastLoginAt: new Date('2026-01-01T00:00:00Z'), createdAt: new Date('2025-12-01T00:00:00Z'),
    bannedAt: null, age: 25, profileCompleted: true,
  };
  const extras: CandidateExtras = {
    tribeIds: ['z', 'a'], mutualCount: 2, firstMutualId: 'm2', mutualUsername: 'kofi',
    sharedRsvpCount: 1, distanceKm: 12, geoAuthorized: true, source: 'fof', exploration: false,
  };

  it('masque le pays quand sa visibilité le refuse', () => {
    expect(toSafeFeatures(row, extras, false).country).toBeNull();
    expect(toSafeFeatures(row, extras, true).country).toBe('CI');
  });

  it('ne recopie aucun champ sensible et garde la distance côté serveur', () => {
    const unsafeRow = { ...row, ethnicity: 'x', region: 'y', village: 'z', roots: {}, residenceCountry: 'FR', level: 9, xp: 99, glow: 'red' };
    const safe = toSafeFeatures(unsafeRow, extras, true);
    for (const field of ['ethnicity', 'region', 'village', 'roots', 'residenceCountry', 'level', 'xp', 'glow']) {
      expect(Object.hasOwn(safe, field)).toBe(false);
    }
    expect(safe.distanceKm).toBe(12);
    expect(safe.city).toBe('abidjan');
    expect(safe.topTribeId).toBe('a');
    expect(safe.connectorId).toBe('m2');
  });
});
