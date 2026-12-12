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

  it('accepte au maximum cinq liens sociaux valides', () => {
    const five = Object.fromEntries(
      Array.from({ length: 5 }, (_, i) => [`platform${i}`, `user${i}`]),
    );
    expect(profilePatchSchema.safeParse({ socialLinks: five }).success).toBe(true);
    expect(profilePatchSchema.safeParse({ socialLinks: { ...five, six: 'user6' } }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ socialLinks: { custom: 'javascript:alert(1)' } }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ socialLinks: { custom: 'http://localhost/x' } }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ socialLinks: { instagram: '@valid.handle' } }).success).toBe(true);
  });

  it('exige au moins un champ présent', () => {
    expect(profilePatchSchema.safeParse({}).success).toBe(false);
  });

  it('ignore silencieusement une résidence envoyée par un ancien client (IP only)', () => {
    const parsed = profilePatchSchema.safeParse({
      name: 'Alice',
      residenceCountry: 'Bénin',
      residenceRegion: 'Atlantique',
      residenceCity: 'Cotonou',
      residenceSource: 'user',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).toEqual({ name: 'Alice' });
    expect(parsed.data).not.toHaveProperty('residenceCity');
  });
});
