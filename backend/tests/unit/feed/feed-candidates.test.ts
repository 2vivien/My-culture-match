import { describe, it, expect } from 'vitest';
import { DEFAULT_FEED_CONFIG } from '../../../src/modules/recommendation/config/feed.config';
import { mergeCandidates, type CandidateRef } from '../../../src/modules/recommendation/feed/feed-candidates';

const refs = (n: number, prefix: string, original = false): CandidateRef[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, originalPostId: original ? `orig${i % 3}` : null }));

describe('feed retrieval — budget et déduplication', () => {
  it('respecte la priorité des sources et les plafonds', () => {
    const out = mergeCandidates({ following: refs(200, 'f'), trending: refs(30, 't') });
    expect(out).toHaveLength(DEFAULT_FEED_CONFIG.caps.following + DEFAULT_FEED_CONFIG.caps.trending);
    expect(out[0]).toBe('f0');
    expect(out.filter((id) => id.startsWith('t'))).toHaveLength(DEFAULT_FEED_CONFIG.caps.trending);
  });

  it('dédup par postId et par originalPostId', () => {
    const out = mergeCandidates({ following: [{ id: 'a', originalPostId: 'x' }], tribes: [{ id: 'b', originalPostId: 'x' }, { id: 'c' }, { id: 'c' }] });
    expect(out).toEqual(['a', 'c']);
  });

  it('est déterministe et borné à 300 même avec cinq sources saturées', () => {
    const all = { following: refs(400, 'f'), celebrity: refs(400, 'c'), tribes: refs(400, 'b'), topics: refs(400, 'o'), trending: refs(400, 't') };
    expect(mergeCandidates(all)).toEqual(mergeCandidates(all));
    expect(mergeCandidates(all)).toHaveLength(300);
  });
});
