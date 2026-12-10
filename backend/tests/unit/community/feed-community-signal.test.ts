import { describe, it, expect } from 'vitest';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../../../src/modules/recommendation/config/community.config';
import { applyCommunitySignal, applyFormatQuota, communityPostScore } from '../../../src/modules/recommendation/community/feed-community-signal';

describe('feed — signal communauté borné et quota de format', () => {
  it('flag off laisse le score legacy exact', () => {
    expect(applyCommunitySignal(0.42, 1, C)).toBe(0.42);
    expect(applyCommunitySignal(0.42, 0, C)).toBe(0.42);
  });

  it('l ajustement reste borné à ±0,10 et nul sans tribu', () => {
    const on = { ...C, flags: { ...C.flags, communitySignal: true } };
    expect(applyCommunitySignal(0.5, 0.5, on)).toBe(0.5);
    expect(applyCommunitySignal(0.5, 1, on)).toBeCloseTo(0.6, 8);
    expect(applyCommunitySignal(0.5, 0, on)).toBeCloseTo(0.4, 8);
    expect(communityPostScore(undefined, undefined, undefined, false, on)).toBe(0.5);
  });

  it('C_post pondère .55/.25/.20 et sature les amis', () => {
    expect(communityPostScore(1, 1, 10, true, C)).toBeGreaterThan(0.99);
    expect(communityPostScore(0.2, 0.4, 0, false, C)).toBeLessThan(0.5);
  });

  it('le quota de format plafonne à 12 pour k=30 avant relaxation', () => {
    const types = ['Text', 'Images', 'Link', 'discussion', 'question', 'poll'];
    const posts = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, type: types[i % types.length]! }));
    const page = applyFormatQuota(posts, 30, C);
    expect(page.items).toHaveLength(30);
    expect(page.consumed).toBe(30);
    expect(Math.max(...types.map((t) => page.items.filter((p) => p.type === t).length))).toBeLessThanOrEqual(12);
  });

  it('pagination complète, sans doublon ni saut, même avec quota saturé', () => {
    const all = Array.from({ length: 70 }, (_, i) => ({ id: `p${i}`, type: i % 4 === 0 ? 'Images' : 'Text' }));
    const seen = new Set<string>(); let cursor = 0;
    while (cursor < all.length) {
      const page = applyFormatQuota(all.slice(cursor), 30, C);
      expect(page.consumed).toBeGreaterThan(0);
      expect(page.items).toHaveLength(Math.min(30, all.length - cursor));
      for (const p of page.items) { expect(seen.has(p.id)).toBe(false); seen.add(p.id); }
      cursor += page.consumed;
    }
    expect(seen.size).toBe(70);
  });
});
