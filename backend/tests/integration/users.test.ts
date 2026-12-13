import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { redis } from '../../src/infrastructure/redis';

const app = createApp();

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

// Âge minimal : 16 ans. Une date fixe finit par devenir majeure : on prend 10 ans avant aujourd'hui.
const MINOR_BIRTHDATE = new Date(Date.now() - 10 * 365.25 * 24 * 3600 * 1000).toISOString().slice(0, 10);

async function getOtpCode(email: string): Promise<string> {
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error(`OTP introuvable pour ${email}`);
  return (JSON.parse(raw) as { code: string }).code;
}

interface Session {
  token: string;
  email: string;
}

async function onboardNewUser(overrides: Record<string, unknown> = {}): Promise<Session> {
  const email = `ob-${unique()}@example.com`;
  const ip = `10.20.${Math.floor(Math.random() * 200)}.1`;
  await testRequest(app, '/api/auth/send-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email }),
  });
  const code = await getOtpCode(email);
  const verify = await testRequest(app, '/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email, code }),
  });
  const body = (await verify.json()) as { token: string };

  const payload = {
    email,
    name: 'Aïcha',
    username: `aicha${unique()}`,
    avatarSeed: 'aicha-seed',
    gender: 'female',
    seeking: 'friendship',
    birthdate: '1995-06-15',
    roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
    languages: ['fr', 'fon'],
    intention: 'dating',
    acceptedTermsAt: new Date().toISOString(),
    ...overrides,
  };

  const res = await testRequest(app, '/api/onboarding', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${body.token}` },
    body: JSON.stringify(payload),
  });
  expect(res.status).toBe(201);
  return { token: body.token, email };
}

beforeAll(async () => {
  await redis.flushall();
});

afterAll(async () => {
  await redis.flushall();
  await redis.quit();
});

describe('POST /api/onboarding', () => {
  it('complète le profil d’un nouveau compte (201)', async () => {
    const { token } = await onboardNewUser();
    const res = await testRequest(app, '/api/users/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const me = (await res.json()) as { name: string; profileCompleted: boolean };
    expect(me.name).toBe('Aïcha');
    expect(me.profileCompleted).toBe(true);
  });

  it('refuse une seconde soumission (409 ALREADY_ONBOARDED)', async () => {
    const { email, token } = await onboardNewUser();
    const payload = {
      email,
      name: 'Aïcha',
      username: `aicha${unique()}`,
      gender: 'female',
      seeking: 'friendship',
      birthdate: '1995-06-15',
      roots: { country: 'Bénin' },
      languages: ['fr'],
      intention: 'dating',
      acceptedTermsAt: new Date().toISOString(),
    };
    const res = await testRequest(app, '/api/onboarding', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('ALREADY_ONBOARDED');
  });

  it('refuse un mineur (403 UNDERAGE)', async () => {
    const email = `minor-${unique()}@example.com`;
    const ip = `10.20.${Math.floor(Math.random() * 200)}.3`;
    await testRequest(app, '/api/auth/send-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ email }),
    });
    const code = await getOtpCode(email);
    const verify = await testRequest(app, '/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ email, code }),
    });
    const { token } = (await verify.json()) as { token: string };

    const res = await testRequest(app, '/api/onboarding', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        email,
        name: 'Jeune',
        username: `jeune${unique()}`,
        gender: 'non-binary',
        seeking: 'friendship',
        birthdate: MINOR_BIRTHDATE,
        roots: { country: 'Bénin' },
        languages: ['fr'],
        intention: 'friendship',
        acceptedTermsAt: new Date().toISOString(),
      }),
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('UNDERAGE');
  });

  it('refuse un email différent de la session (403 EMAIL_MISMATCH)', async () => {
    const { token } = await onboardNewUser();
    const res = await testRequest(app, '/api/onboarding', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        email: `autre-${unique()}@example.com`,
        name: 'Aïcha',
        username: `aicha${unique()}`,
        gender: 'female',
        seeking: 'friendship',
        birthdate: '1995-06-15',
        roots: { country: 'Bénin' },
        languages: ['fr'],
        intention: 'dating',
        acceptedTermsAt: new Date().toISOString(),
      }),
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('EMAIL_MISMATCH');
  });

  it('refuse un username déjà pris (409 + suggestions)', async () => {
    const first = await onboardNewUser();

    // Second compte (email distinct) qui tente de prendre le même username
    const email2 = `ob2-${unique()}@example.com`;
    const ip2 = `10.20.${Math.floor(Math.random() * 200)}.2`;
    await testRequest(app, '/api/auth/send-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip2 },
      body: JSON.stringify({ email: email2 }),
    });
    const code2 = await getOtpCode(email2);
    const verify2 = await testRequest(app, '/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip2 },
      body: JSON.stringify({ email: email2, code: code2 }),
    });
    const { token: token2 } = (await verify2.json()) as { token: string };

    // Récupère le username du premier compte
    const me = await testRequest(app, '/api/users/me', {
      headers: { Authorization: `Bearer ${first.token}` },
    });
    const { username } = (await me.json()) as { username: string };

    const res = await testRequest(app, '/api/onboarding', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token2}` },
      body: JSON.stringify({
        email: email2,
        name: 'Amadou',
        username,
        gender: 'male',
        seeking: 'friendship',
        birthdate: '1992-03-10',
        roots: { country: 'Sénégal' },
        languages: ['fr'],
        intention: 'friendship',
        acceptedTermsAt: new Date().toISOString(),
      }),
    });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string; details: { suggestions: string[] } } };
    expect(body.error.code).toBe('USERNAME_TAKEN');
    expect(body.error.details.suggestions.length).toBeGreaterThan(0);
  });
});

describe('GET /api/users/:id — profil public', () => {
  it('renvoie le profil sans email', async () => {
    const { token, email } = await onboardNewUser();
    const me = await testRequest(app, '/api/users/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { id } = (await me.json()) as { id: string };

    const res = await testRequest(app, '/api/users/' + id, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.id).toBe(id);
    expect(body.email).toBeUndefined();
    expect(email).not.toBe(body.email);
  });

  it('refuse (403) un utilisateur inconnu, sans révéler s’il existe', async () => {
    const { token } = await onboardNewUser();
    const res = await testRequest(app, '/api/users/unknown-id-123', {
      headers: { Authorization: `Bearer ${token}` },
    });
    // Même réponse qu'un profil masqué par ses préférences de confidentialité : pas d'oracle d'existence.
    expect(res.status).toBe(403);
  });
});

describe('Confidentialité — countryVisibility sur les origines', () => {
  const currentUserId = async (token: string): Promise<string> => {
    const res = await testRequest(app, '/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
    return ((await res.json()) as { id: string }).id;
  };

  it('masque toutes les données d’origine quand countryVisibility=nobody', async () => {
    const owner = await onboardNewUser();
    const viewer = await onboardNewUser();
    const id = await currentUserId(owner.token);

    const res = await testRequest(app, '/api/consent/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${owner.token}` },
      body: JSON.stringify({ countryVisibility: 'nobody' }),
    });
    expect(res.status).toBe(200);

    const publicProfile = await testRequest(app, `/api/users/${id}`, {
      headers: { Authorization: `Bearer ${viewer.token}` },
    });
    expect(publicProfile.status).toBe(200);
    const body = (await publicProfile.json()) as Record<string, unknown>;
    for (const key of ['country', 'region', 'village', 'ethnicity', 'roots']) {
      expect(body).not.toHaveProperty(key);
    }

    const own = await testRequest(app, `/api/users/${id}`, {
      headers: { Authorization: `Bearer ${owner.token}` },
    });
    const ownBody = (await own.json()) as Record<string, unknown>;
    expect(ownBody.country).toBe('Bénin');
    expect(ownBody.roots).toBeDefined();
  });
});

describe('Onboarding — persistance des champs du formulaire', () => {
  it('conserve et restitue les détails transmis après inscription', async () => {
    const details = {
      occupation: { domain: 'Culture', title: 'Artiste' },
      values: ['Famille', 'Tradition'],
      preference: 'same',
      diaspora: 'Abroad',
      familyQuiz: 'married',
      situation: 'Stable',
      criteria: ['Respect', 'Humour'],
      bio: 'Passionnée de culture vodun et de cuisine béninoise.',
      location: 'Cotonou, Bénin',
      residenceCountry: 'Bénin',
      residenceRegion: 'Atlantique',
      residenceCity: 'Cotonou',
    };
    const { token } = await onboardNewUser(details);

    const me = await testRequest(app, '/api/users/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(me.status).toBe(200);
    const body = (await me.json()) as Record<string, unknown>;
    expect(body.occupation).toEqual(details.occupation);
    expect(body.values).toEqual(details.values);
    expect(body.preference).toBe(details.preference);
    expect(body.diaspora).toBe(details.diaspora);
    expect(body.familyQuiz).toBe(details.familyQuiz);
    expect(body.situation).toBe(details.situation);
    expect(body.criteria).toEqual(details.criteria);
    expect(body.bio).toBe(details.bio);
    expect(body.location).toBe(details.location);
    // La résidence envoyée à l'onboarding est ignorée (IP uniquement) : en
    // test l'IP est privée, donc aucune résidence n'est détectée/stockée.
    expect(body.residenceCountry).toBeNull();
    expect(body.residenceRegion).toBeNull();
    expect(body.residenceCity).toBeNull();
    // Les origines restent distinctes de la résidence (IP).
    expect(body.country).toBe('Bénin');
    expect(body.village).toBe('Abomey');
  });
});

describe('Confidentialité — profileVisibility sur la consultation du profil', () => {
  const setProfileVisibility = async (token: string, profileVisibility: string) => {
    const res = await testRequest(app, '/api/consent/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ profileVisibility }),
    });
    expect(res.status).toBe(200);
  };

  const profileRoutes = async (viewerToken: string, targetId: string) => {
    const headers = { Authorization: `Bearer ${viewerToken}` };
    return Promise.all([
      testRequest(app, `/api/users/${targetId}`, { headers }),
      testRequest(app, `/api/users/${targetId}/posts`, { headers }),
      testRequest(app, `/api/users/${targetId}/karma`, { headers }),
    ]);
  };

  const currentUserId = async (token: string): Promise<string> => {
    const res = await testRequest(app, '/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
    return ((await res.json()) as { id: string }).id;
  };

  it('refuse à un autre compte toutes les routes quand profileVisibility=nobody', async () => {
    const owner = await onboardNewUser();
    const viewer = await onboardNewUser();
    const id = await currentUserId(owner.token);

    await setProfileVisibility(owner.token, 'nobody');
    for (const res of await profileRoutes(viewer.token, id)) expect(res.status).toBe(403);
  });

  it('autorise un autre compte quand profileVisibility=everyone', async () => {
    const owner = await onboardNewUser();
    const viewer = await onboardNewUser();
    const id = await currentUserId(owner.token);

    await setProfileVisibility(owner.token, 'everyone');
    for (const res of await profileRoutes(viewer.token, id)) expect(res.status).toBe(200);
  });

  it('refuse un lecteur sans relation quand profileVisibility=friends', async () => {
    const owner = await onboardNewUser();
    const viewer = await onboardNewUser();
    const id = await currentUserId(owner.token);

    await setProfileVisibility(owner.token, 'friends');
    for (const res of await profileRoutes(viewer.token, id)) expect(res.status).toBe(403);
  });

  it('laisse toujours le propriétaire consulter ses propres données', async () => {
    const owner = await onboardNewUser();
    const id = await currentUserId(owner.token);

    await setProfileVisibility(owner.token, 'nobody');
    for (const res of await profileRoutes(owner.token, id)) expect(res.status).toBe(200);
  });
});

describe('PATCH /api/users/me — mise à jour du profil', () => {
  it('met à jour bio et occupation (200)', async () => {
    const { token } = await onboardNewUser();
    const res = await testRequest(app, '/api/users/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        bio: 'Passionnée de culture vodun et de cuisine béninoise.',
        occupation: { domain: 'Culture', title: 'Artiste' },
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { bio: string; occupation: { domain: string } };
    expect(body.bio).toBe('Passionnée de culture vodun et de cuisine béninoise.');
    expect(body.occupation.domain).toBe('Culture');
  });

  it('ignore une résidence déclarée dans le PATCH (200, résidence inchangée)', async () => {
    const { token } = await onboardNewUser();
    const res = await testRequest(app, '/api/users/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        bio: 'Passionnée de culture vodun et de cuisine béninoise.',
        residenceCountry: 'Bénin',
        residenceRegion: 'Atlantique',
        residenceCity: 'Cotonou',
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.bio).toBe('Passionnée de culture vodun et de cuisine béninoise.');
    expect(body.residenceCountry).toBeNull();
    expect(body.residenceRegion).toBeNull();
    expect(body.residenceCity).toBeNull();
  });

  it('refuse une date de naissance sous l’âge minimum (403)', async () => {
    const { token } = await onboardNewUser();
    const underage = new Date(Date.now() - 10 * 365.25 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const res = await testRequest(app, '/api/users/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ birthdate: underage }),
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('UNDERAGE');
  });

  it('rejette une bio trop courte (400)', async () => {
    const { token } = await onboardNewUser();
    const res = await testRequest(app, '/api/users/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ bio: 'courte' }),
    });
    expect(res.status).toBe(400);
  });

  it('rejette un champ inconnu (400 strict)', async () => {
    const { token } = await onboardNewUser();
    const res = await testRequest(app, '/api/users/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ hackerField: 'x' }),
    });
    expect(res.status).toBe(400);
  });
});
