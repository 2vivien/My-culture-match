import { describe, it, expect } from 'vitest';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../../../src/modules/recommendation/config/community.config';
import { selectDiverse, tribeSimilarity } from '../../../src/modules/recommendation/community/mmr';
import type { RankCandidate } from '../../../src/modules/recommendation/community/community.types';

const make = (i: number): RankCandidate => {
  const base = {
    tribe: { id: `t${i}`, name: `T${i}`, tag: `t${i}`, topic: `topic${i % 8}`, desc: null, createdAt: `2025-01-${String(i % 28 + 1).padStart(2, '0')}T00:00:00Z`, memberCount: i * 10, cultures: [`c${i % 6}`], langs: ['fr'], ownerId: `u${i}`, joined: i % 20 === 0 },
    viewer: { id: 'v', values: ['x'], languages: ['fr'], country: null, region: null, diaspora: null, joinedTopics: [], hasFollows: true, locationConsent: true },
    quality: { tribeId: `t${i}`, computedAt: new Date(), windowStart: new Date(), actifs: 5, memberCount: i * 10, posts30d: 5, postsPerActive: 1, reports30dWeighted: 0, reportsPer100: 0, retained90: 0.5, hhiAuthors: 0.2, meaningfulComments: 0.5, rulesCount: 1, modsCount: 1, resolved90: 1, ageDays: 30, languesActives: [], cultureCodes: [], qSaine: 0.5, qReport: 1, qRetention: 0.5, qDiversity: 0.8, qDiscussion: 0.5, qModeration: 0.7, qSeniority: 0.6, qActiveRate: 0.5, qRaw: 0.6, quality: 0.6 },
    ctx: { seenCount: 0, negativeFeedback: 0, sharedFriends: 0, eventsSameBucket: 0, eventsTotal: 0, daysSinceLastPost: 1, unexpectedness: 0.5, isExploration: false },
    score: 0.9 - i * 0.001, components: { interest: 0.5, culture: 0.5, language: 0.5, friend: 0.5, activity: 0.5, distance: 0.5, quality: 0.6, novelty: 0.5 },
    reason: null, exploration: i % 5 === 0, horsBulle: i % 7 === 0,
  };
  return base as RankCandidate;
};

describe('selectDiverse — quotas, diversité, déterminisme', () => {
  it('respecte les quotas topic/culture/owner/joined', () => {
    const items = Array.from({ length: 40 }, (_, i) => make(i));
    const out = selectDiverse(items, 12, C);
    expect(out).toHaveLength(12);
    const count = (key: (c: RankCandidate) => string) => {
      const m = new Map<string, number>();
      for (const c of out) m.set(key(c), (m.get(key(c)) ?? 0) + 1);
      return Math.max(0, ...m.values());
    };
    expect(count((c) => c.tribe.topic ?? '')).toBeLessThanOrEqual(C.quota.topic);
    expect(count((c) => c.tribe.cultures[0] ?? '')).toBeLessThanOrEqual(C.quota.culture);
    expect(count((c) => c.tribe.ownerId)).toBeLessThanOrEqual(C.quota.owner);
    expect(out.filter((c) => c.tribe.joined).length).toBeLessThanOrEqual(C.quota.joined);
  });

  it('garantit au moins 30% de topics distincts et est déterministe', () => {
    const items = Array.from({ length: 40 }, (_, i) => make(i));
    const a = selectDiverse(items, 12, C); const b = selectDiverse([...items].reverse(), 12, C);
    expect(new Set(a.map((c) => c.tribe.topic)).size / 12).toBeGreaterThanOrEqual(C.diversityFloor);
    expect(a.map((c) => c.tribe.id)).toEqual(b.map((c) => c.tribe.id));
  });

  it('réserve les slots exploration et hors bulle quand des candidats existent', () => {
    const out = selectDiverse(Array.from({ length: 40 }, (_, i) => make(i)), 12, C);
    expect(out.filter((c) => c.exploration).length).toBeGreaterThanOrEqual(C.explorationSlots);
    expect(out.filter((c) => c.horsBulle).length).toBeGreaterThanOrEqual(1);
  });

  it('remplit la page quand tous les candidats violent deux quotas', () => {
    const pool = Array.from({ length: 5 }, (_, i) => {
      const c = make(i);
      return { ...c, tribe: { ...c.tribe, ownerId: 'same', cultures: ['same'], topic: 'same' } };
    });
    const out = selectDiverse(pool, 5, C);
    expect(out).toHaveLength(Math.min(5, pool.length));
    expect(new Set(out.map((c) => c.tribe.id)).size).toBe(5);
  });

  it('remplit tous les slots exploration, pas un seul', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({
      ...make(i), exploration: i >= 3, horsBulle: false,
    }));
    const out = selectDiverse(items, 3, C);
    expect(out.filter((c) => c.exploration).length).toBeGreaterThanOrEqual(C.explorationSlots);
  });

  it('dégrade sans erreur avec moins de candidats que la page', () => {
    expect(selectDiverse([make(1), make(2)], 12, C)).toHaveLength(2);
    expect(selectDiverse([], 12, C)).toEqual([]);
    expect(tribeSimilarity(make(1), make(1))).toBeCloseTo(1, 5);
  });
});
