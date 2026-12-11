import { describe, expect, it } from 'vitest';
import { savePlaceSchema } from '../../../src/modules/places/places.schemas';

describe('POST /api/places/saved — validation', () => {
  it('accepte un identifiant de lieu non vide', () => {
    expect(savePlaceSchema.safeParse({ placeId: 'place-1' }).success).toBe(true);
  });

  it('rejette un identifiant vide, absent ou un champ supplémentaire', () => {
    for (const body of [{ placeId: '' }, {}, { placeId: 'p', extra: true }, { placeId: 12 }]) {
      expect(savePlaceSchema.safeParse(body).success).toBe(false);
    }
  });
});
