import { describe, it, expect } from 'vitest';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../../../src/modules/recommendation/config/community.config';
import { assignExploration } from '../../../src/modules/recommendation/community/serendipity';
import type { CommunityInput } from '../../../src/modules/recommendation/community/community.types';

const input = (id: string, topic: string, culture: string, lang: string, seenCount: number): CommunityInput => ({
  tribe: { id, name: topic, tag: null, topic, desc: null, createdAt: '2025-01-01T00:00:00Z', memberCount: 10,
    cultures: [culture], langs: [lang], ownerId: `o${id}`, joined: false },
  viewer: { id: 'v', values: ['musique'], languages: ['en'], country: null, region: null, diaspora: null, joinedTopics: [], hasFollows: false, locationConsent: false },
  quality: { tribeId: id, computedAt: new Date(), windowStart: new Date(), actifs: 5, memberCount: 10, posts30d: 5, postsPerActive: 1,
    reports30dWeighted: 0, reportsPer100: 0, retained90: 0.5, hhiAuthors: 0.2, meaningfulComments: 0.5, rulesCount: 2, modsCount: 1,
    resolved90: 1, ageDays: 60, languesActives: [{ code: lang, n: 3 }], cultureCodes: [{ code: culture, n: 3 }],
    qSaine: 0.5, qReport: 1, qRetention: 0.5, qDiversity: 0.8, qDiscussion: 0.5, qModeration: 0.8, qSeniority: 1,
    qActiveRate: 0.5, qRaw: 0.7, quality: 0.8 },
  ctx: { seenCount, negativeFeedback: 0, sharedFriends: 0, eventsSameBucket: 0, eventsTotal: 0,
    daysSinceLastPost: 1, unexpectedness: 0, isExploration: false },
});

describe('assignExploration — sérendipité calculée', () => {
  it('dérive unexpectedness du maxSim réel, pas d une constante 0,5', () => {
    const known = input('known', 'cuisine', 'BJ', 'fr', 2);
    const near = input('near', 'cuisine', 'BJ', 'fr', 0);
    const far = input('far', 'musique', 'SN', 'en', 0);
    const serendipity = assignExploration([known, near, far], C);
    expect(near.ctx.unexpectedness).toBe(0);
    expect(far.ctx.unexpectedness).toBe(1);
    expect(near.ctx.unexpectedness).not.toBe(0.5);
    expect(far.ctx.unexpectedness).not.toBe(0.5);
    expect(serendipity.get('near')).toBe(0);
    expect(serendipity.get('far')).toBeGreaterThan(0.15);
    expect(far.ctx.isExploration).toBe(true);
    expect(near.ctx.isExploration).toBe(false);
  });
});
