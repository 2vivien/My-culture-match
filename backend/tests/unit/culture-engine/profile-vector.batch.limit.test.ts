import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

vi.mock('drizzle-orm', () => ({
  and: (...a: unknown[]) => a, asc: (c: unknown) => c, eq: (...a: unknown[]) => a,
  isNull: (c: unknown) => c, lt: (...a: unknown[]) => a, or: (...a: unknown[]) => a,
  sql: (strings: unknown) => strings,
}));
vi.mock('../../../src/modules/culture-engine/profile-vector', () => ({ buildUserProfileVector: () => ({}) }));

const h = vi.hoisted(() => ({ db: { select: vi.fn(), insert: vi.fn() }, warn: vi.fn() }));
vi.mock('../../../src/infrastructure/database', () => ({
  db: h.db,
  schema: {
    users: { id: 'users.id', roots: 'users.roots', values: 'users.values', languages: 'users.languages', ethnicity: 'users.ethnicity', country: 'users.country', region: 'users.region', profileCompleted: 'users.profileCompleted', updatedAt: 'users.updatedAt' },
    userProfileVectors: { userId: 'vectors.userId', vector: 'vectors.vector', updatedAt: 'vectors.updatedAt' },
  },
}));
vi.mock('../../../src/middleware/logger', () => ({ logger: { warn: h.warn } }));

import { MAX_VECTOR_PASSES, isStalledVectorPage, recomputeStaleProfileVectors } from '../../../src/modules/culture-engine/profile-vector.batch';

const user = (id: string) => ({ id, roots: null, values: ['cuisine'], languages: ['fr'], ethnicity: null, country: 'BJ', region: null });

beforeEach(() => vi.clearAllMocks());

describe('culture-engine — batch vecteurs borné', () => {
  it('détecte une page sans progression', () => {
    expect(isStalledVectorPage(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(isStalledVectorPage(['a', 'b'], ['a', 'c'])).toBe(false);
    expect(isStalledVectorPage(['a', 'b'], null)).toBe(false);
    expect(MAX_VECTOR_PASSES).toBe(20);
  });

  it('s’arrête dès qu’une passe ne recompute aucun nouvel id', async () => {
    const query = chain([user('u1'), user('u2')]);
    h.db.select.mockReturnValue(query);
    h.db.insert.mockReturnValue(chain([]));
    await expect(recomputeStaleProfileVectors(2, 3)).resolves.toBe(2);
    expect(h.db.select).toHaveBeenCalledTimes(2);
    expect(query.calls).toContain('orderBy');
    expect(h.warn).toHaveBeenCalledOnce();
  });

  it('s’arrête au plafond de passes même quand le stale se résorbe', async () => {
    h.db.select
      .mockReturnValueOnce(chain([user('u1'), user('u2')]))
      .mockReturnValueOnce(chain([user('u3'), user('u4')]))
      .mockReturnValueOnce(chain([user('u5'), user('u6')]));
    h.db.insert.mockReturnValue(chain([]));
    await expect(recomputeStaleProfileVectors(2, 3)).resolves.toBe(6);
    expect(h.db.select).toHaveBeenCalledTimes(3);
    expect(h.warn).not.toHaveBeenCalled();
  });

  it('s’arrête immédiatement sur une page vide', async () => {
    h.db.select.mockReturnValue(chain([]));
    await expect(recomputeStaleProfileVectors(500, 20)).resolves.toBe(0);
    expect(h.db.select).toHaveBeenCalledTimes(1);
    expect(h.db.insert).not.toHaveBeenCalled();
  });
});
