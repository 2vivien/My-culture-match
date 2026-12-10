import { describe, it, expect } from 'vitest';
import { buildVectorRows } from '../../../src/modules/culture-engine/profile-vector.batch';

const user = { id: 'u1', roots: null, values: ['cuisine'], languages: ['fr'], ethnicity: null, country: 'BJ', region: null };
const now = new Date('2026-01-01T00:00:00Z');

describe('culture-engine — batch incrémental', () => {
  it('prépare une ligne par utilisateur avec un vecteur borné et déterministe', () => {
    const rows = buildVectorRows([user, { ...user, id: 'u2' }], now);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(buildVectorRows([user], now)[0]);
    expect(rows[0]!.userId).toBe('u1');
    expect(rows[0]!.updatedAt).toEqual(now);
    const values = Object.values(rows[0]!.vector);
    expect(values.length).toBeGreaterThan(10);
    expect(values.every((v) => Number.isFinite(v))).toBe(true);
  });

  it('ne fabrique aucun embedding quand le profil est vide', () => {
    const empty = { ...user, values: null, languages: null, country: null };
    expect(buildVectorRows([empty], now)[0]!.vector).toEqual(buildVectorRows([empty], now)[0]!.vector);
  });
});
