import { describe, expect, it } from 'vitest';
import { situationDetailsSchema } from '../../../src/shared/utils/situation';

describe('situationDetailsSchema', () => {
  it('accepte un objet vide et des détails complets', () => {
    expect(situationDetailsSchema.parse({})).toEqual({});
    expect(
      situationDetailsSchema.parse({
        partnerName: 'Aïcha',
        partnerSince: '2024-05-12',
        partnerId: 'u-123',
        partnerHandle: 'aicha',
      }),
    ).toEqual({
      partnerName: 'Aïcha',
      partnerSince: '2024-05-12',
      partnerId: 'u-123',
      partnerHandle: 'aicha',
    });
  });

  it('rejette une date invalide et un champ inconnu', () => {
    expect(situationDetailsSchema.safeParse({ partnerSince: '12/05/2024' }).success).toBe(false);
    expect(situationDetailsSchema.safeParse({ spouseName: 'Aïcha' }).success).toBe(false);
  });

  it('accepte explicitement null pour effacer un détail', () => {
    expect(situationDetailsSchema.parse({ partnerName: null, partnerSince: null })).toEqual({
      partnerName: null,
      partnerSince: null,
    });
  });
});
