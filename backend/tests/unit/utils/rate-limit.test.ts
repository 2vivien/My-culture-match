import { describe, it, expect } from 'vitest';
import { parseRateLimitResult } from '../../../src/shared/utils/rate-limit';

describe('rate-limit — réponse Lua atomique', () => {
  it('parse compteur et TTL', () => {
    expect(parseRateLimitResult([3, 58])).toEqual({ count: 3, ttl: 58 });
    expect(parseRateLimitResult(['2', '30'])).toEqual({ count: 2, ttl: 30 });
  });

  it('neutralise une réponse absurde', () => {
    expect(parseRateLimitResult(undefined)).toEqual({ count: 0, ttl: 0 });
    expect(parseRateLimitResult(['x', null])).toEqual({ count: 0, ttl: 0 });
  });
});
