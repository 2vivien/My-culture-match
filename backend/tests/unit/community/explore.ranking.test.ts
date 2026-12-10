import { describe, it, expect, vi } from 'vitest';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../../../src/modules/recommendation/config/community.config';
import { explainEvent, explainTribe, toExploreEvent } from '../../../src/modules/recommendation/orchestration/explore.explain';
import type { RankCandidate } from '../../../src/modules/recommendation/community/community.types';

vi.mock('../../../src/modules/explore/explore.service', () => ({ getExploreData: async () => ({ tribes: [], moreTribes: [], following: [], images: [], videos: [] }) }));
vi.mock('../../../src/shared/utils/blocks', () => ({ blockedCounterparts: async () => new Set<string>() }));
vi.mock('../../../src/modules/location/location.service', () => ({ mutualFollowIds: async () => new Set<string>() }));
vi.mock('../../../src/modules/recommendation/data/community.cache', () => ({
  visitorCounts: async () => new Map<string, number>(), seenCounts: async () => new Map<string, number>(), markSeen: async () => undefined,
}));
vi.mock('../../../src/modules/recommendation/data/community.repository', () => ({
  fetchViewer: async () => ({ user: { id: 'u1', values: ['cuisine'], languages: ['fr'], country: 'SN', region: null, diaspora: null }, follows: [], joined: [], locationConsent: false }),
  fetchTribes: async () => [{ id: 't1', name: 'Cuisine', tag: 'cuisine', topic: 'cuisine', desc: null, createdById: 'owner1', memberCount: 10, createdAt: new Date(), visitors: 0, avatar: null, glow: 'none' }],
  fetchFeedback: async () => [], fetchQuality: async () => new Map(), fetchSharedFriends: async () => new Map(),
}));
vi.mock('../../../src/modules/recommendation/data/community-events.repository', () => ({ fetchEventsForTribes: async () => [] }));

const candidate = (): RankCandidate => ({
  tribe: { id: 't1', name: 'Cuisine', tag: 'cuisine', topic: 'cuisine', desc: null, createdAt: '2025-01-01T00:00:00Z', memberCount: 10, cultures: ['SN'], langs: ['fr'], ownerId: 'o1', joined: false },
  viewer: { id: 'u1', values: ['cuisine'], languages: ['fr'], country: 'SN', region: null, diaspora: null, joinedTopics: [], hasFollows: false, locationConsent: false },
  quality: { tribeId: 't1', computedAt: new Date(), windowStart: new Date(), actifs: 3, memberCount: 10, posts30d: 6, postsPerActive: 2, reports30dWeighted: 0, reportsPer100: 0, retained90: 0.5, hhiAuthors: 0.2, meaningfulComments: 0.5, rulesCount: 3, modsCount: 1, resolved90: 1, ageDays: 90, languesActives: [{ code: 'fr', n: 3 }], cultureCodes: [{ code: 'SN', n: 3 }], qSaine: 0.5, qReport: 1, qRetention: 0.5, qDiversity: 0.8, qDiscussion: 0.5, qModeration: 1, qSeniority: 1, qActiveRate: 0.5, qRaw: 0.7, quality: 0.7 },
  ctx: { seenCount: 0, negativeFeedback: 0, sharedFriends: 1, eventsSameBucket: 0, eventsTotal: 0, daysSinceLastPost: 2, unexpectedness: 0.5, isExploration: false },
  score: 0.5, components: { interest: 0.4, culture: 6 / 11, language: 1, friend: 0.3, activity: 0.6, distance: 0.5, quality: 0.7, novelty: 0.9 },
  reason: null, exploration: false, horsBulle: false,
});

describe('explore V2 — explicabilité et contrat', () => {
  it('ne produit que des raisons mappées aux features', () => {
    expect(explainTribe(candidate())).toBe('Des personnes que tu suis appartiennent à cette communauté');
    const cold = candidate(); cold.components = { ...cold.components, interest: 0.1, friend: 0, language: 0.5, culture: 0.5, activity: 0.1, novelty: 0.1 };
    cold.quality = { ...cold.quality, quality: 0.2 };
    expect(explainTribe(cold)).toBe('Découverte');
  });

  it('les raisons événement suivent la table J et le DTO masque les coordonnées', () => {
    const e = { id: 'e1', title: 'Fête', startsAt: new Date(), endsAt: null, visibility: 'public', status: 'active', organizerId: 'o1', tribeId: 't1', placeId: null, locationLabel: 'Dakar', createdAt: new Date(), country: 'SN', going: 3, interested: 2, myRsvp: 'interested' as const, friendsGoing: 2 };
    expect(explainEvent(e, 'SN', 0.7)).toBe('Des personnes que tu suis y participent');
    const dto = toExploreEvent(e, explainEvent(e, 'SN', 0.7));
    expect(dto).not.toHaveProperty('latitude'); expect(dto).not.toHaveProperty('longitude');
    expect(dto.location).toEqual({ country: 'SN', bucket: 'SN' });
    expect(dto.myRsvp).toBe('interested');
  });

  it('l orchestration garde les clés du contrat et events toujours présent', async () => {
    const { getRankedExploreData } = await import('../../../src/modules/recommendation/orchestration/explore.ranking.service');
    const out = await getRankedExploreData('u1');
    expect(Object.keys(out).sort()).toEqual(['events', 'following', 'images', 'moreTribes', 'tribes', 'videos']);
    expect(out.events).toEqual([]);
    expect((out.tribes as Array<{ id: string }>)[0]?.id).toBe('t1');
  });

  it('le flag par défaut est désactivé dans la configuration injectée', () => {
    expect(C.flags.exploreV2).toBe(false);
    expect(C.flags.communitySignal).toBe(false);
  });
});
