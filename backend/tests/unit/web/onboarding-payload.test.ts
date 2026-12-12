import { describe, expect, it } from 'vitest';
import { toOnboardingApiPayload } from '../../../../myculturematch-web/src/services/onboarding.service';

const base = {
  email: 'aicha@example.com',
  acceptedTermsAt: '2026-01-01T00:00:00.000Z',
  intention: 'union',
  gender: 'Femme',
  seeking: 'love',
  residenceCountry: 'Bénin',
  name: 'Aïcha',
  username: 'aicha',
  birthdate: '1995-06-15',
  age: 31,
  avatarSeed: 'aicha',
  roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
  occupation: { domain: 'Culture', title: 'Artiste' },
  values: ['Famille', 'Tradition'],
  languages: ['fr', 'fon'],
  preference: 'same',
  diaspora: 'Abroad',
  familyQuiz: 'married',
  situation: 'Stable',
  criteria: ['Respect', 'Humour'],
  bio: 'Passionnée de culture vodun et de cuisine béninoise.',
};

describe('toOnboardingApiPayload — contrat complet', () => {
  it('transmet tous les détails renseignés, jamais la résidence (IP only)', () => {
    const payload = toOnboardingApiPayload(base);
    expect(payload).not.toHaveProperty('residenceCountry');
    expect(payload).not.toHaveProperty('residenceRegion');
    expect(payload).not.toHaveProperty('residenceCity');
    expect(payload).toMatchObject({
      occupation: base.occupation,
      values: base.values,
      preference: 'same',
      diaspora: 'Abroad',
      familyQuiz: 'married',
      situation: 'Stable',
      criteria: base.criteria,
      bio: base.bio,
    });
    expect(payload.roots).toEqual(base.roots);
  });

  it('omet les champs vides au lieu d’envoyer des valeurs invalides', () => {
    const payload = toOnboardingApiPayload({
      ...base,
      residenceCountry: '',
      occupation: { domain: '', title: '' },
      values: [],
      criteria: [],
      bio: 'court',
      preference: '   ',
    });
    expect(payload).not.toHaveProperty('residenceCountry');
    expect(payload).not.toHaveProperty('occupation');
    expect(payload).not.toHaveProperty('values');
    expect(payload).not.toHaveProperty('criteria');
    expect(payload).not.toHaveProperty('bio');
    expect(payload).not.toHaveProperty('preference');
  });
});
