import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ queries: [] as string[] }));
vi.mock('../../../src/infrastructure/database', () => ({
  db: {
    execute: vi.fn(async (q: unknown) => {
      h.queries.push(flatten(q));
      return [{ tribe_id: 't1', n: 2 }];
    }),
  },
  schema: {},
}));

function flatten(q: unknown): string {
  if (!q || typeof q !== 'object') return '';
  const chunks = (q as { queryChunks?: unknown[] }).queryChunks ?? [];
  let out = '';
  for (const c of chunks) {
    const v = (c as { value?: unknown }).value;
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) out += v.join('');
    else if (c && typeof c === 'object') out += flatten(c);
  }
  return out;
}

import { fetchSharedFriends } from '../../../src/modules/recommendation/data/community.repository';
import { fetchEventsForTribes } from '../../../src/modules/recommendation/data/community-events.repository';

describe('amis communs — statut de suivi (#364)', () => {
  it('ne compte que les follows ACCEPTED (PENDING et autres statuts exclus par le prédicat)', async () => {
    h.queries.length = 0;
    const res = await fetchSharedFriends('u-viewer', ['t1']);
    expect(res.get('t1')).toBe(2);
    expect(h.queries).toHaveLength(1);
    expect(h.queries[0]).toContain("f.status = 'ACCEPTED'");
    expect(h.queries[0]).not.toContain("'ACTIVE'");
    expect(h.queries[0]).not.toContain("'PENDING'");
  });

  it('même statut ACCEPTED pour les amis présents aux événements', async () => {
    h.queries.length = 0;
    await fetchEventsForTribes('u-viewer', ['t1']);
    expect(h.queries[0]).toContain("f.status = 'ACCEPTED'");
    expect(h.queries[0]).not.toContain("'ACTIVE'");
  });
});
