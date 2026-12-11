import { describe, expect, it } from 'vitest';
import { AUDIENCE_MAX, normalizeAudienceIds } from '../../../src/modules/location/location.audience';

describe('normalizeAudienceIds — liste à persister', () => {
  it('déduplique, ignore la personne elle-même et les identifiants vides', () => {
    expect(normalizeAudienceIds('selected', ['a', 'a', '', 'me', 'b'], 'me')).toEqual(['a', 'b']);
  });

  it('vide la liste dès que le mode repasse à default', () => {
    expect(normalizeAudienceIds('default', ['a'], 'me')).toEqual([]);
  });

  it('conserve la liste pour except et la borne à 200', () => {
    expect(normalizeAudienceIds('except', ['a'], 'me')).toEqual(['a']);
    expect(() => normalizeAudienceIds('selected', Array.from({ length: AUDIENCE_MAX + 1 }, (_, i) => `u${i}`), 'me'))
      .toThrowError(/200/);
  });
});
