import { describe, expect, it } from 'vitest';
import { CAPS } from '../../../src/modules/follows/follow-suggestion.constants';
import { dimensionSignals } from '../../../src/modules/follows/follow-suggestion.dimensions';
import { mmrSelect, similarity } from '../../../src/modules/follows/follow-suggestion.mmr';
import { clamp01, geoAffinity, hashScore, jaccard, logPopularity, saturation, weightedMean } from '../../../src/modules/follows/follow-suggestion.operators';
import { buildReasons } from '../../../src/modules/follows/follow-suggestion.reasons';
import { scoreFollowSuggestion } from '../../../src/modules/follows/follow-suggestion.scoring';
import { ABSENT, isAbsent, type SafeProfile, type ScoredCandidate, type ViewerFeatures } from '../../../src/modules/follows/follow-suggestion.types';

const NOW = Date.parse('2026-01-01T00:00:00.000Z');
const DAY = 86400000;

const viewer: ViewerFeatures = {
  values: ['paix'], criteria: ['culture'], languages: ['fr'], country: 'FR',
  intention: 'friendship', seeking: 'friendship', preference: null, diaspora: null,
  familyQuiz: null, tribeIds: ['t1'], bio: 'salut',
};

function candidate(id: string, overrides: Partial<SafeProfile> = {}): SafeProfile {
  return {
    id, name: id, username: id, avatar: null, isPrivate: false,
    values: ['paix'], criteria: ['culture'], languages: ['fr'],
    intention: 'friendship', seeking: 'friendship', preference: null, diaspora: null,
    familyQuiz: null, bio: 'bonjour', country: 'FR',
    tribeIds: ['t1'], mutualCount: 1, firstMutualId: 'm1', mutualUsername: 'kofi',
    sharedRsvpCount: 0, distanceKm: null, geoAuthorized: false, source: 'pool', exploration: false,
    city: 'paris', topTribeId: 't1', connectorId: 'm1', followersCount: 100,
    lastLoginAt: new Date(NOW), createdAt: new Date(NOW - 10 * DAY),
    communication: ABSENT, ...overrides,
  };
}

const score = (profile: SafeProfile) => scoreFollowSuggestion(profile, viewer, { now: NOW }).score;

describe('opérateurs', () => {
  it('jaccard est symétrique et insensible aux accents/casse', () => {
    expect(jaccard(['Café', 'Paix'], ['cafe', 'paix'])).toBe(1);
    expect(jaccard(['A', 'B'], ['B', 'C'])).toBe(jaccard(['B', 'C'], ['A', 'B']));
    expect(jaccard([], [])).toBe(0);
  });

  it('clamp01 élimine NaN, infinis, négatifs', () => {
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clamp01(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(clamp01(-2)).toBe(0);
  });

  it('la saturation des amis communs est monotone et plafonnée à 20', () => {
    expect(saturation(0)).toBe(0);
    expect(saturation(1)).toBeLessThan(saturation(2));
    expect(saturation(2)).toBeLessThan(saturation(20));
    expect(saturation(20)).toBe(saturation(10000));
  });

  it('la popularité logarithmique est plafonnée', () => {
    expect(logPopularity(10000)).toBe(1);
    expect(logPopularity(1e12)).toBe(1);
    expect(logPopularity(-4)).toBe(0);
  });

  it('la géo est absente si non autorisée, hors rayon ou invalide', () => {
    expect(geoAffinity(3)).toBeGreaterThan(0);
    expect(isAbsent(geoAffinity(51))).toBe(true);
    expect(isAbsent(geoAffinity(Number.NaN))).toBe(true);
    expect(isAbsent(geoAffinity(null))).toBe(true);
  });

  it('hashScore est déterministe, distinct et borné dans [0,1)', () => {
    const a = hashScore('me', 'u1');
    expect(a).toBe(hashScore('me', 'u1'));
    expect(a).not.toBe(hashScore('me', 'u2'));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(1);
  });

  it('weightedMean renvoie ABSENT quand tous les termes sont absents', () => {
    expect(isAbsent(weightedMean([{ weight: 1, value: ABSENT }, { weight: 2, value: ABSENT }]))).toBe(true);
  });
});

describe('scoreFollowSuggestion', () => {
  it('produit toujours un score fini dans [0,1]', () => {
    const profils = [
      candidate('a'),
      candidate('b', { mutualCount: -5, followersCount: -2, sharedRsvpCount: -1 }),
      candidate('c', { values: null, languages: null, country: null, lastLoginAt: null, followersCount: Number.NaN }),
      candidate('d', { values: Array(100).fill('x'), createdAt: new Date(Number.NaN) }),
    ];
    for (const profile of profils) {
      const value = score(profile);
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it('neutralise une dimension absente au lieu de la pénaliser', () => {
    const absent = candidate('absent', { values: null, criteria: null, languages: null, tribeIds: [] });
    const mismatch = candidate('mismatch', { values: ['guerre'], languages: ['en'], tribeIds: ['t2'] });
    const signalsAbsent = dimensionSignals(absent, viewer, { now: NOW });
    expect(signalsAbsent.interest).toBe(ABSENT);
    expect(signalsAbsent.language).toBe(ABSENT);
    expect(signalsAbsent.community).toBe(ABSENT);
    expect(score(absent)).toBeGreaterThanOrEqual(score(mismatch) - 0.02);
  });

  it('ignore le pays masqué et n’en produit aucune raison', () => {
    const visible = candidate('visible', { country: 'FR' });
    const hidden = candidate('hidden', { country: null });
    const other = candidate('other', { country: 'JP' });
    expect(dimensionSignals(hidden, viewer, { now: NOW }).country).toBe(ABSENT);
    expect(score(hidden)).toBeGreaterThan(score(other));
    const noOtherReason = { mutualCount: 0, mutualUsername: null, values: ['guerre'], languages: ['en'], tribeIds: ['t2'] };
    expect(buildReasons(candidate('hidden2', { ...noOtherReason, country: null }),
      dimensionSignals(candidate('hidden2', { ...noOtherReason, country: null }), viewer, { now: NOW }))).not.toContain('Même pays');
    expect(buildReasons(candidate('visible2', { ...noOtherReason, country: 'FR' }),
      dimensionSignals(candidate('visible2', { ...noOtherReason, country: 'FR' }), viewer, { now: NOW }))).toContain('Même pays');
    expect(score({ ...visible, country: 'JP' })).toBe(score(other));
  });

  it('ne dépend d’aucun champ sensible', () => {
    const base = candidate('base');
    const enriched = {
      ...base, ethnicity: 'x', region: 'y', village: 'z', roots: { country: 'ZZ' },
      residenceCountry: 'ZZ', residenceRegion: 'R', residenceCity: 'C', level: 99,
      xp: 9999, glow: 'red', ip: '1.2.3.4',
    };
    expect(score(enriched)).toBe(score(base));
  });

  it('n’utilise la distance que si elle est autorisée', () => {
    const unauthorized = candidate('no', { distanceKm: 2, geoAuthorized: false });
    const authorized = candidate('yes', { distanceKm: 2, geoAuthorized: true });
    expect(isAbsent(dimensionSignals(unauthorized, viewer, { now: NOW }).geo)).toBe(true);
    expect(score(authorized)).toBeGreaterThan(score(unauthorized));
    const nearby = candidate('nearby', {
      distanceKm: 2, geoAuthorized: true, mutualCount: 0, mutualUsername: null,
      values: ['guerre'], languages: ['en'], tribeIds: ['t2'], createdAt: new Date(NOW - 100 * DAY),
    });
    expect(buildReasons(nearby, dimensionSignals(nearby, viewer, { now: NOW }))).toContain('À proximité');
  });

  it('limite les explications à deux et n’invente rien', () => {
    const reasons = buildReasons(candidate('r', { mutualCount: 2, sharedRsvpCount: 2, distanceKm: 1, geoAuthorized: true }),
      dimensionSignals(candidate('r', { mutualCount: 2, sharedRsvpCount: 2, distanceKm: 1, geoAuthorized: true }), viewer, { now: NOW }));
    expect(reasons).toHaveLength(2);
    expect(reasons[0]).toContain('@kofi');
    expect(reasons.join(' ')).not.toMatch(/\d+\s*km/);
  });
});

describe('mmrSelect', () => {
  const scored = (id: string, value: number, overrides: Partial<SafeProfile> = {}): ScoredCandidate =>
    ({ profile: candidate(id, overrides), score: value, signals: dimensionSignals(candidate(id, overrides), viewer, { now: NOW }) });

  it('pénalise la similarité avec les candidats déjà retenus', () => {
    const picked = mmrSelect([
      scored('b', 0.9, { values: ['paix'] }),
      scored('a', 0.8, { values: ['paix'] }),
      scored('c', 0.75, { values: ['voyage'] }),
    ], 2);
    expect(picked.map((item) => item.profile.id)).toEqual(['b', 'c']);
    expect(similarity(candidate('x', { values: ['paix'] }), candidate('y', { values: ['paix'] }))).toBeGreaterThan(
      similarity(candidate('x', { values: ['paix'] }), candidate('y', { values: ['voyage'] })),
    );
  });

  it('est déterministe quel que soit l’ordre d’entrée', () => {
    const pool = [scored('a', 0.6), scored('b', 0.6), scored('c', 0.6)];
    expect(mmrSelect(pool, 3).map((item) => item.profile.id)).toEqual(['a', 'b', 'c']);
    expect(mmrSelect([...pool].reverse(), 3).map((item) => item.profile.id)).toEqual(['a', 'b', 'c']);
  });

  it('applique les plafonds de diversité', () => {
    const pool = Array.from({ length: 10 }, (_, index) => scored(`s${index}`, 0.5, { city: 'paris', connectorId: null }));
    expect(mmrSelect(pool, 20)).toHaveLength(CAPS.sameCity);
    const unknown = Array.from({ length: 10 }, (_, index) => scored(`u${index}`, 0.5, { city: null, connectorId: null, topTribeId: null }));
    expect(mmrSelect(unknown, 20)).toHaveLength(CAPS.unknownCity);
  });

  it('renvoie 20 profils avec les slots d’exploration en fin de liste', () => {
    const regular = Array.from({ length: 30 }, (_, index) => scored(`r${index}`, 0.9 - index / 100, { city: `c${index}`, topTribeId: null, connectorId: null }));
    const exploration = Array.from({ length: 5 }, (_, index) => scored(`e${index}`, 0.4, { source: 'exploration', exploration: true, city: `x${index}`, topTribeId: null, connectorId: null }));
    const result = mmrSelect([...regular, ...exploration], 20);
    expect(result).toHaveLength(20);
    expect(result.slice(-2).every((item) => item.profile.source === 'exploration')).toBe(true);
  });

  it('applique les plafonds tribu principale et connecteur commun', () => {
    const tribe = Array.from({ length: 10 }, (_, index) => scored(`t${index}`, 0.5, { city: `c${index}`, topTribeId: 't1', connectorId: null }));
    expect(mmrSelect(tribe, 20)).toHaveLength(CAPS.sameTopTribe);
    const connector = Array.from({ length: 10 }, (_, index) => scored(`b${index}`, 0.5, { city: `c${index}`, topTribeId: null, connectorId: 'm1' }));
    expect(mmrSelect(connector, 20)).toHaveLength(CAPS.sameConnector);
  });

  it('exclut l’exploration sous le seuil F ≥ 0.2', () => {
    const regular = Array.from({ length: 20 }, (_, index) => scored(`r${index}`, 0.5, { city: `c${index}`, topTribeId: null, connectorId: null }));
    const low = scored('low', 0.19, { exploration: true, city: 'x', topTribeId: null, connectorId: null });
    const result = mmrSelect([...regular, low], 20);
    expect(result).toHaveLength(20);
    expect(result.some((item) => item.profile.id === 'low')).toBe(false);
  });
});
