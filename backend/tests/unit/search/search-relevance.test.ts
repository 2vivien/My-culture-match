import { describe, it, expect } from 'vitest';
import { orderByRelevance } from '../../../src/modules/search/search-relevance';

describe('search — pertinence Meilisearch', () => {
  it('trie selon le rang Meili et départage par id', () => {
    const rows = [{ id: 'c' }, { id: 'a' }, { id: 'b' }];
    expect(orderByRelevance(rows, ['b', 'c', 'a']).map((r) => r.id)).toEqual(['b', 'c', 'a']);
    expect(orderByRelevance(rows, []).map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });

  it('ne mute pas les résultats et reste déterministe', () => {
    const rows = [{ id: 'x' }, { id: 'y' }];
    expect(orderByRelevance(rows, ['y', 'x'])).toEqual(orderByRelevance(rows, ['y', 'x']));
    expect(rows.map((r) => r.id)).toEqual(['x', 'y']);
  });
});
