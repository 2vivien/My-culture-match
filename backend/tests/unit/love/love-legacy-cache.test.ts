import { describe, expect, it } from 'vitest';
import type { FieldAccess } from '../../../src/modules/consent/consent.policy';
import { revalidatedCachedCandidates } from '../../../src/modules/love/legacy/love-legacy.candidates';
import type { LoveCandidateDto } from '../../../src/modules/love/love.types';

function candidate(id: string): LoveCandidateDto {
  return {
    id, name: id, username: id, avatar: null, bio: null, location: null, country: null,
    gender: null, age: 25, matchScore: 50, sharedValues: [],
  };
}

function access(profile: boolean): FieldAccess {
  return { profile, photos: true, country: true, relationshipStatus: true };
}

const cached = [candidate('a'), candidate('b'), candidate('c')];

describe('P1-5 — revalidation du cache candidats Love legacy', () => {
  it('conserve les candidats toujours éligibles', () => {
    const likes = new Map([['a', true], ['b', true], ['c', true]]);
    const fields = new Map([['a', access(true)], ['b', access(true)], ['c', access(true)]]);
    expect(revalidatedCachedCandidates(cached, likes, fields).map((c) => c.id)).toEqual(['a', 'b', 'c']);
  });

  it('exclut un candidat dont le consentement Love a été retiré', () => {
    const likes = new Map([['a', true], ['b', false], ['c', true]]);
    const fields = new Map(cached.map((c) => [c.id, access(true)]));
    expect(revalidatedCachedCandidates(cached, likes, fields).map((c) => c.id)).toEqual(['a', 'c']);
  });

  it('exclut un candidat devenu invisible', () => {
    const likes = new Map(cached.map((c) => [c.id, true]));
    const fields = new Map([['a', access(true)], ['b', access(false)], ['c', access(true)]]);
    expect(revalidatedCachedCandidates(cached, likes, fields).map((c) => c.id)).toEqual(['a', 'c']);
  });

  it('exclut par défaut un candidat absent des maps (fail closed)', () => {
    expect(revalidatedCachedCandidates(cached, new Map(), new Map())).toEqual([]);
  });
});
