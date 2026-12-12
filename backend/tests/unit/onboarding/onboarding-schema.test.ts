import { describe, expect, it } from 'vitest';
import { onboardingSchema } from '../../../src/modules/onboarding/onboarding.schemas';

const payload = {
  email: 'aicha@example.com',
  name: 'Aïcha',
  username: 'aicha',
  gender: 'female',
  seeking: 'friendship',
  birthdate: '1995-06-15',
  roots: { country: 'Bénin' },
  languages: ['fr'],
  intention: 'dating',
  acceptedTermsAt: '2020-01-01T00:00:00Z',
};

describe('onboardingSchema — résidence jamais déclarée (IP only)', () => {
  it('accepte un payload valide sans résidence', () => {
    expect(onboardingSchema.safeParse(payload).success).toBe(true);
  });

  it('ignore silencieusement une résidence envoyée par un ancien client', () => {
    const parsed = onboardingSchema.safeParse({
      ...payload,
      residenceCountry: 'Bénin',
      residenceRegion: 'Atlantique',
      residenceCity: 'Cotonou',
      residenceSource: 'user',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).not.toHaveProperty('residenceCountry');
    expect(parsed.data).not.toHaveProperty('residenceRegion');
    expect(parsed.data).not.toHaveProperty('residenceCity');
    expect(parsed.data).not.toHaveProperty('residenceSource');
  });
});
