import { describe, expect, it } from 'vitest';
import { profilePatchSchema } from '../../../src/modules/users/users.schemas';

describe('profilePatchSchema — convention d’effacement', () => {
  it('accepte null pour effacer la bio et les champs facultatifs', () => {
    expect(profilePatchSchema.safeParse({ bio: null, country: null, languages: null }).success).toBe(true);
    expect(profilePatchSchema.safeParse({ socialLinks: null, occupation: null }).success).toBe(true);
    expect(profilePatchSchema.safeParse({ village: null, values: null, criteria: null }).success).toBe(true);
  });

  it('refuse une bio non vide trop courte et une liste de langues vide', () => {
    expect(profilePatchSchema.safeParse({ bio: 'court' }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ languages: [] }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ bio: null, languages: [] }).success).toBe(false);
  });

  it('exige au moins un champ présent', () => {
    expect(profilePatchSchema.safeParse({}).success).toBe(false);
  });
});
