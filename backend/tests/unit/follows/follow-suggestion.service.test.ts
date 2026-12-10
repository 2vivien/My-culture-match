import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  retrieve: vi.fn(), access: vi.fn(), filters: vi.fn(),
}));
vi.mock('../../../src/modules/follows/follow-suggestion.retrieval', () => ({ retrieveSuggestions: h.retrieve }));
vi.mock('../../../src/modules/consent/consent.service', () => ({ discoverableFieldsFor: h.access }));
vi.mock('../../../src/modules/follows/follow-suggestion.filters', () => ({ relationFilterSets: h.filters }));

import { getRankedFollowSuggestions } from '../../../src/modules/follows/follow-suggestion.service';
import type { DiscoverableAccess } from '../../../src/modules/consent/consent.discoverable';
import type { RetrievalResult, SourceMetadata } from '../../../src/modules/follows/follow-suggestion.retrieval.types';
import type { SuggestionRow, ViewerFeatures } from '../../../src/modules/follows/follow-suggestion.types';

const viewer: ViewerFeatures = {
  values: ['paix'], criteria: null, languages: ['fr'], country: 'FR', intention: null,
  seeking: null, preference: null, diaspora: null, familyQuiz: null, tribeIds: ['t1'], bio: null,
};

function row(id: string): SuggestionRow {
  return {
    id, name: id, username: id, avatar: null, isPrivate: false,
    values: ['paix'], criteria: null, languages: ['fr'], intention: null, seeking: null,
    preference: null, diaspora: null, familyQuiz: null, bio: 'bonjour', country: 'FR',
    location: 'Paris', followersCount: 100,
    lastLoginAt: new Date('2026-01-01T00:00:00Z'), createdAt: new Date('2025-12-01T00:00:00Z'),
    bannedAt: null, age: 25, profileCompleted: true,
  };
}

function meta(): SourceMetadata {
  return {
    source: 'fof', mutualCount: 1, firstMutualId: 'friend', mutualUsername: 'kofi',
    distanceKm: null, geoAuthorized: false, sharedRsvpCount: 0, exploration: false,
  };
}

const access = (overrides: Partial<DiscoverableAccess> = {}): DiscoverableAccess => ({
  profile: true, photos: true, country: true, relationshipStatus: true, discoverable: true,
  requestable: true, flags: { friend: false, fof: false, nearby: false },
  visibility: { discovery: 'everyone', request: 'everyone', profile: 'everyone' }, ...overrides,
});

function setup(ids: string[], overrides: Record<string, Partial<DiscoverableAccess>> = {}): void {
  h.retrieve.mockResolvedValue({
    viewer, viewerBanned: false, candidates: ids.map(row), tribes: new Map(ids.map((id) => [id, ['t1']])),
    meta: new Map(ids.map((id) => [id, meta()])),
  } satisfies RetrievalResult);
  h.access.mockResolvedValue(new Map(ids.map((id) => [id, access(overrides[id])])));
  h.filters.mockResolvedValue({ existing: new Set<string>(), blocked: new Set<string>(), dismissed: new Set<string>() });
}

beforeEach(() => vi.resetAllMocks());

describe('getRankedFollowSuggestions', () => {
  it('produit un DTO complet avec score à 4 décimales, signaux et raison historique', async () => {
    setup(['u1']);
    const { suggestions } = await getRankedFollowSuggestions('me');
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]).toMatchObject({
      id: 'u1', mutualCount: 1, mutualUsername: 'kofi', country: 'FR',
      reason: 'Suivi(e) par @kofi', reasons: ['Suivi(e) par @kofi', 'Intérêts communs'],
    });
    expect(suggestions[0]!.score).toBeGreaterThanOrEqual(0);
    expect(suggestions[0]!.score).toBeLessThanOrEqual(1);
    expect(suggestions[0]!.score).toBe(Math.round(suggestions[0]!.score * 1e4) / 1e4);
    expect(suggestions[0]!.reasons.length).toBeLessThanOrEqual(2);
    expect(suggestions[0]!.signals.sharedValues).toBe(1);
  });

  it('exclut les relations existantes, blocages, dismiss et profils non découvrables', async () => {
    setup(['a', 'b', 'c', 'd', 'e'], { e: { discoverable: false, visibility: { discovery: 'nobody', request: 'everyone', profile: 'everyone' } } });
    h.filters.mockResolvedValue({ existing: new Set(['a']), blocked: new Set(['b']), dismissed: new Set(['c']) });
    const { suggestions } = await getRankedFollowSuggestions('me');
    expect(suggestions.map((item) => item.id)).toEqual(['d']);
  });

  it('masque le pays et la raison pays quand countryVisibility le refuse', async () => {
    setup(['u1'], { u1: { country: false } });
    const { suggestions } = await getRankedFollowSuggestions('me');
    expect(suggestions[0]!.country).toBeNull();
    expect(suggestions[0]!.reasons).not.toContain('Même pays');
  });

  it('plafonne le classement à 20 et reste déterministe', async () => {
    const ids = Array.from({ length: 30 }, (_, index) => `u${index}`);
    const varied = (candidates: SuggestionRow[]): RetrievalResult => ({
      viewer, viewerBanned: false, candidates,
      tribes: new Map(ids.map((id) => [id, []])),
      meta: new Map(candidates.map((candidate, index) => [candidate.id, {
        ...meta(), firstMutualId: `friend${index}`, mutualUsername: null,
      }])),
    });
    h.retrieve.mockResolvedValue(varied(ids.map((id, index) => ({ ...row(id), location: `City${index}` }))));
    h.access.mockResolvedValue(new Map(ids.map((id) => [id, access()])));
    h.filters.mockResolvedValue({ existing: new Set<string>(), blocked: new Set<string>(), dismissed: new Set<string>() });
    const first = await getRankedFollowSuggestions('me');
    expect(first.suggestions).toHaveLength(20);
    h.retrieve.mockResolvedValue(varied([...ids].reverse().map((id, index) => ({ ...row(id), location: `City${index}` }))));
    h.access.mockResolvedValue(new Map(ids.map((id) => [id, access()])));
    const second = await getRankedFollowSuggestions('me');
    expect(second.suggestions.map((item) => item.id)).toEqual(first.suggestions.map((item) => item.id));
  });

  it('renvoie une liste vide sans candidat', async () => {
    h.retrieve.mockResolvedValue({ viewer, viewerBanned: false, candidates: [], tribes: new Map(), meta: new Map() });
    await expect(getRankedFollowSuggestions('me')).resolves.toEqual({ suggestions: [] });
    expect(h.access).not.toHaveBeenCalled();
  });
});
