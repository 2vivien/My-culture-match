import { describe, it, expect } from 'vitest';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../../../src/modules/recommendation/config/community.config';
import { activityFit } from '../../../src/modules/recommendation/community/activity-fit';
import { cultureFit } from '../../../src/modules/recommendation/community/culture-fit';
import { distanceFit } from '../../../src/modules/recommendation/community/distance-fit';
import { friendOverlap } from '../../../src/modules/recommendation/community/friend-overlap';
import { interestFit } from '../../../src/modules/recommendation/community/interest-fit';
import { languageFit } from '../../../src/modules/recommendation/community/language-fit';
import { novelty } from '../../../src/modules/recommendation/community/novelty';
import { qualitySignals } from '../../../src/modules/recommendation/community/community-quality';
import type { QualityRow, TribeFeatures, ViewerFeatures } from '../../../src/modules/recommendation/community/community.types';

const tribe: TribeFeatures = { id: 't1', name: 'Cuisine béninoise', tag: 'cuisine', topic: 'cuisine béninoise', desc: 'recettes du Bénin', createdAt: new Date().toISOString(), memberCount: 100, cultures: ['BJ'], langs: ['fr'], ownerId: 'u1', joined: false };
const viewer: ViewerFeatures = { id: 'v1', values: ['cuisine'], languages: ['fr'], country: 'BJ', region: 'Dakar', diaspora: null, joinedTopics: [], hasFollows: true, locationConsent: true };
const q = (patch: Partial<QualityRow> = {}): QualityRow => ({
  tribeId: 't1', computedAt: new Date(), windowStart: new Date(), actifs: 10, memberCount: 100, ageDays: 60,
  posts30d: 30, postsPerActive: 3, reports30dWeighted: 0, reportsPer100: 0, retained90: 0.4,
  hhiAuthors: 0.2, meaningfulComments: 0.6, rulesCount: 3, modsCount: 1, resolved90: 1,
  languesActives: [{ code: 'fr', n: 5 }], cultureCodes: [{ code: 'BJ', n: 4 }],
  qSaine: 0, qReport: 0, qRetention: 0, qDiversity: 0, qDiscussion: 0, qModeration: 0, qSeniority: 0, qActiveRate: 0, qRaw: 0, quality: 0.6, ...patch,
});

describe('composantes pures — neutralité et monotonie', () => {
  it('I est neutre à 0,5 si un profil est vide et augmente avec le recouvrement', () => {
    const cold = { ...viewer, values: [], languages: [], diaspora: null };
    expect(interestFit(cold, tribe, C)).toBe(0.5);
    const strong = { ...tribe, name: 'Cuisine', tag: 'cuisine', topic: 'cuisine', desc: null };
    expect(interestFit(viewer, strong, C)).toBeGreaterThan(interestFit(viewer, tribe, C));
  });

  it('I normalise les tokens du viewer comme ceux de la tribu', () => {
    const v = { ...viewer, values: ['CUISINE'], languages: ['fr'] };
    const t = { ...tribe, topic: 'cuisine', name: 'Cuisine', tag: 'cuisine', desc: null };
    expect(interestFit(v, t, C)).toBeGreaterThan(0.4);
  });

  it('K vaut 6/11 si le pays est partagé, 5/11 sinon, 0,5 sans donnée', () => {
    expect(cultureFit('BJ', ['BJ'], C)).toBeCloseTo(6 / 11, 8);
    expect(cultureFit('SN', ['BJ'], C)).toBeCloseTo(5 / 11, 8);
    expect(cultureFit(null, ['BJ'], C)).toBe(0.5);
    expect(cultureFit('BJ', [], C)).toBe(0.5);
  });

  it('L et F sont bornés et neutres au cold start', () => {
    expect(languageFit(['fr'], [])).toBe(0.5);
    expect(languageFit(['fr'], ['fr'])).toBe(1);
    expect(friendOverlap(0, false, C)).toBe(0.5);
    expect(friendOverlap(100, true, C)).toBeGreaterThan(friendOverlap(10, true, C));
    expect(friendOverlap(100, true, C)).toBeLessThanOrEqual(1);
  });

  it('A et D restent dans [0,1] et D est neutre sans consentement', () => {
    expect(activityFit(q(), 0, C)).toBeGreaterThan(activityFit(q(), 100, C));
    expect(activityFit(q(), 0, C)).toBeLessThanOrEqual(1);
    expect(distanceFit(false, 10, 10)).toBe(0.5);
    expect(distanceFit(true, 1, 2)).toBe(0.5);
  });

  it('N décroît avec les vues et la taille', () => {
    expect(novelty(0, 0, C)).toBeGreaterThan(novelty(4, 10_000, C));
    expect(novelty(4, 10_000, C)).toBeGreaterThanOrEqual(0);
  });

  it('q6 modération suit la part des reports résolus (pondération .4/.3/.3 inchangée)', () => {
    expect(qualitySignals(q({ resolved90: 0.5, rulesCount: 3, modsCount: 1 }), C).qModeration).toBeCloseTo(0.85, 8);
    expect(qualitySignals(q({ resolved90: 0, rulesCount: 0, modsCount: 0 }), C).qModeration).toBe(0);
  });

  it('q_saine est monotone jusqu au logcap, sans plafond préalable', () => {
    expect(qualitySignals(q({ postsPerActive: 1 }), C).qSaine).toBeLessThan(qualitySignals(q({ postsPerActive: 6 }), C).qSaine);
    expect(qualitySignals(q({ postsPerActive: 6 }), C).qSaine).toBeLessThanOrEqual(1);
  });

  it('q3 rétention reste non triviale (membres >90j actifs / membres >90j)', () => {
    const r = qualitySignals(q({ retained90: 0.25, actifs: 10 }), C);
    expect(r.qRetention).toBeCloseTo((10 * 0.5 + 10 * 0.25) / 20, 8);
    expect(r.qRetention).not.toBe(1);
  });

  it('Q est insensible au volume brut et q6/q7 ignorent actifs', () => {
    const base = qualitySignals(q(), C);
    const spam = qualitySignals(q({ posts30d: 1e6, postsPerActive: 12, hhiAuthors: 0.99 }), C);
    expect(spam.quality).toBeLessThanOrEqual(1);
    expect(qualitySignals(q({ rulesCount: 3, modsCount: 1, ageDays: 1_000_000 }), C).qSeniority).toBe(1);
    expect(base.qModeration).toBeCloseTo(1, 8);
  });
});
