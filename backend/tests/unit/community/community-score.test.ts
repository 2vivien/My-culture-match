import { describe, it, expect } from 'vitest';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../../../src/modules/recommendation/config/community.config';
import { compareRanked, scoreCommunity } from '../../../src/modules/recommendation/community/community-score';
import type { CommunityInput, RankCandidate } from '../../../src/modules/recommendation/community/community.types';

const input = (patch: Partial<CommunityInput> = {}): CommunityInput => {
  const base = {
    tribe: { id: 't1', name: 'Cuisine', tag: 'cuisine', topic: 'cuisine', desc: null, createdAt: '2025-01-01T00:00:00Z', memberCount: 100, cultures: ['BJ'], langs: ['fr'], ownerId: 'u1', joined: false },
    viewer: { id: 'v1', values: ['cuisine'], languages: ['fr'], country: 'BJ', region: 'Dakar', diaspora: null, joinedTopics: [], hasFollows: true, locationConsent: true },
    quality: { tribeId: 't1', computedAt: new Date(), windowStart: new Date(), actifs: 10, memberCount: 100, posts30d: 20, postsPerActive: 2, reports30dWeighted: 0, reportsPer100: 0, retained90: 0.5, hhiAuthors: 0.2, meaningfulComments: 0.5, rulesCount: 2, modsCount: 1, resolved90: 1, ageDays: 100, languesActives: [{ code: 'fr', n: 4 }], cultureCodes: [{ code: 'BJ', n: 3 }], qSaine: 0.8, qReport: 1, qRetention: 0.5, qDiversity: 0.8, qDiscussion: 0.5, qModeration: 0.9, qSeniority: 1, qActiveRate: 0.5, qRaw: 0.7, quality: 0.7 },
    ctx: { seenCount: 0, negativeFeedback: 0, sharedFriends: 2, eventsSameBucket: 1, eventsTotal: 2, daysSinceLastPost: 3, unexpectedness: 0.6, isExploration: false },
  };
  return { ...base, ...patch } as CommunityInput;
};

describe('scoreCommunity — bornes, pénalités, kill switch', () => {
  it('reste dans [0,1] et fini sur un jeu normal et une tribu vide', () => {
    const a = scoreCommunity(input(), C);
    const b = scoreCommunity(input({ quality: { ...input().quality, quality: 0, actifs: 0, postsPerActive: 0, reportsPer100: 1e6 } }), C);
    expect(a.score).toBeGreaterThanOrEqual(0); expect(a.score).toBeLessThanOrEqual(1);
    expect(Number.isFinite(a.score)).toBe(true);
    expect(b.score).toBe(0);
  });

  it('la qualité augmente le score et le déjà-vu le diminue', () => {
    const low = scoreCommunity(input({ quality: { ...input().quality, quality: 0.2 } }), C).score;
    const high = scoreCommunity(input({ quality: { ...input().quality, quality: 0.9 } }), C).score;
    expect(high).toBeGreaterThan(low);
    const seen = scoreCommunity(input({ ctx: { ...input().ctx, seenCount: 2 } }), C).score;
    expect(seen).toBeLessThan(high);
  });

  it('le bonus de sérendipité ne s applique qu en slot exploration', () => {
    const base = scoreCommunity(input(), C).score;
    const explo = scoreCommunity(input({ ctx: { ...input().ctx, isExploration: true } }), C).score;
    expect(explo).toBeGreaterThanOrEqual(base);
    const cold = scoreCommunity(input({ tribe: { ...input().tribe, desc: 'x' }, ctx: { ...input().ctx, isExploration: true, unexpectedness: 0 } }), C).score;
    expect(cold).toBeLessThanOrEqual(explo);
  });

  it('départage C↓ Q↓ taille↓ date↑ id↑ de façon déterministe', () => {
    const a = input(); const mk = (id: string): RankCandidate => ({ ...a, score: 0.5, components: { interest: 0.5, culture: 0.5, language: 0.5, friend: 0.5, activity: 0.5, distance: 0.5, quality: 0.5, novelty: 0.5 }, reason: null, exploration: false, horsBulle: false, tribe: { ...a.tribe, id } });
    expect(compareRanked(mk('b'), mk('a'), C)).toBeGreaterThan(0);
    expect(compareRanked(mk('a'), mk('a'), C)).toBe(0);
  });
});
