import { describe, expect, it } from 'vitest';
import { dimensionSignals } from '../../../src/modules/follows/follow-suggestion.dimensions';
import { toFollowSuggestionDto } from '../../../src/modules/follows/follow-suggestion.dto';
import { ABSENT, type SafeProfile, type ViewerFeatures } from '../../../src/modules/follows/follow-suggestion.types';

const NOW = Date.parse('2026-01-01T00:00:00Z');
const viewer: ViewerFeatures = {
  values: ['paix'], criteria: null, languages: ['fr'], country: 'FR',
  intention: null, seeking: null, preference: null, diaspora: null,
  familyQuiz: null, tribeIds: [], bio: null,
};

function candidate(overrides: Partial<SafeProfile> = {}): SafeProfile {
  return {
    id: 'u1', name: 'U1', username: 'u1', avatar: null, isPrivate: false,
    values: null, criteria: null, languages: null, country: null,
    intention: null, seeking: null, preference: null, diaspora: null,
    familyQuiz: null, bio: null, city: null, topTribeId: null, connectorId: null,
    tribeIds: [], mutualCount: 0, firstMutualId: null, mutualUsername: null,
    sharedRsvpCount: 0, distanceKm: null, geoAuthorized: false, source: 'pool',
    exploration: false, communication: ABSENT, followersCount: 0,
    lastLoginAt: null, createdAt: new Date(NOW),
    ...overrides,
  } as SafeProfile;
}

const dto = (overrides: Partial<SafeProfile> = {}) => {
  const profile = candidate(overrides);
  return toFollowSuggestionDto({
    profile, score: 0.5, signals: dimensionSignals(profile, viewer, { now: NOW }),
  });
};

describe('toFollowSuggestionDto', () => {
  it('n’expose jamais la distance ni de signal geo inversible', () => {
    const result = dto({ distanceKm: 2, geoAuthorized: true });
    expect(result.signals).not.toHaveProperty('geo');
    expect(JSON.stringify(result)).not.toMatch(/km|distance/);
  });

  it('ne fabrique aucune raison « Nouveau sur l’app » à partir de createdAt', () => {
    const result = dto({ createdAt: new Date(NOW - 2 * 86400000) });
    expect(result.reasons).not.toContain('Nouveau sur l’app');
    expect(result.reason).toBe('');
  });

  it('n’affiche ni pays ni raison pays quand countryVisibility le masque', () => {
    const result = dto({ country: null });
    expect(result.country).toBeNull();
    expect(result.reasons).not.toContain('Même pays');
  });

  it('remplit reason avec la première raison scorée', () => {
    const result = dto({ mutualCount: 2, mutualUsername: 'kofi' });
    expect(result.reason).toBe(result.reasons[0]);
    expect(result.reasons[0]).toContain('@kofi');
  });
});
