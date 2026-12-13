import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

// Chaque scénario enchaîne plusieurs appels API : le délai global de 20 s est trop court en local.
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { createSession } from '../../src/modules/auth/session.service';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

/**
 * Matrice de bout en bout de GET /api/location/nearby : visibilité × relation × blocage × fantôme ×
 * expiration × audience × rayon × partage désactivé. La logique pure est couverte en détail dans
 * tests/unit/location/location.nearby.filter.test.ts ; ici on vérifie le câblage réel (SQL, listes, blocages).
 */

const app = createApp();

const unique = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;

interface TestUser { token: string; userId: string }

/**
 * Comptes créés directement en base + session signée : l'OTP est limité à 10 envois/heure/IP et cette
 * matrice crée des dizaines de profils. Les appels testés restent ceux de l'API ; seul le montage change.
 */
async function onboardUser(prefix = 'nbm'): Promise<TestUser> {
  const tag = `${prefix}${unique()}`;
  const [u] = await db.insert(schema.users).values({
    email: `${tag}@example.com`, name: 'Awa', username: tag, avatarSeed: 'seed',
    gender: 'female', seeking: 'friendship', birthdate: new Date('1990-01-01'),
    roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
    languages: ['fr', 'fon'], country: 'Bénin', intention: 'dating',
    profileCompleted: true, acceptedTermsAt: new Date(),
  }).returning({ id: schema.users.id });
  return { token: await createSession(u!.id), userId: u!.id };
}

const auth = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });
const call = (token: string, method: string, path: string, body?: unknown) =>
  testRequest(app, path, { method, headers: auth(token), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

// Cotonou : l'origine est la position stockée du demandeur (le partage doit être activé).
const ORIGIN = { latitude: 6.37, longitude: 2.39 };
const NEAR = { latitude: 6.4, longitude: 2.4 }; // ~3 km
const FAR = { latitude: 7.1, longitude: 2.39 }; // ~80 km

const nearbyIds = async (viewer: TestUser, query = ''): Promise<string[]> => {
  expect((await call(viewer.token, 'PATCH', '/api/users/me/location', { ...ORIGIN, enabled: true, consent: true })).status).toBe(200);
  const res = await call(viewer.token, 'GET', `/api/location/nearby${query}`);
  expect(res.status).toBe(200);
  const body = (await res.json()) as { people: Array<{ id: string }> };
  return body.people.map((p) => p.id);
};

/** Crée un utilisateur qui partage sa position avec les réglages donnés. */
async function sharer(settings: Record<string, unknown> = {}, position = NEAR): Promise<TestUser> {
  const u = await onboardUser('sh');
  expect((await call(u.token, 'PATCH', '/api/users/me/location', { ...position, enabled: true, consent: true })).status).toBe(200);
  const res = await call(u.token, 'PATCH', '/api/location/settings', { visibility: 'nearby', ...settings });
  expect(res.status).toBe(200);
  return u;
}

async function befriend(a: TestUser, b: TestUser) {
  // « Ami » = abonnement mutuel accepté : il faut les deux sens (follows ACCEPTED).
  // Les comptes de test sont publics, donc `follow` est accepté immédiatement.
  expect((await call(a.token, 'POST', `/api/users/${b.userId}/follow`)).status).toBe(200);
  expect((await call(b.token, 'POST', `/api/users/${a.userId}/follow`)).status).toBe(200);
}

beforeAll(async () => {
  await redis.flushall();
});

afterAll(async () => {
  await redis.flushall();
  await closeFeedFanoutQueue();
  await closeSearchQueue();
  await closeEmbeddingQueue();
  await closeCountersFlushQueue();
  await redis.quit();
});

describe('GET /api/location/nearby — visibilité × relation', () => {
  it('nearby et everyone : un inconnu proche est visible ; nobody et friends : non', async () => {
    const viewer = await onboardUser('v');
    const nearby = await sharer({ visibility: 'nearby' });
    const everyone = await sharer({ visibility: 'everyone' });
    const nobody = await sharer({ visibility: 'nobody' });
    const friendsOnly = await sharer({ visibility: 'friends' });
    const fofOnly = await sharer({ visibility: 'friends_of_friends' });
    const ids = await nearbyIds(viewer);
    expect(ids).toContain(nearby.userId);
    expect(ids).toContain(everyone.userId);
    expect(ids).not.toContain(nobody.userId);
    expect(ids).not.toContain(friendsOnly.userId);
    expect(ids).not.toContain(fofOnly.userId);
  });

  it('friends : visible une fois suivi mutuel, invisible de nouveau après suppression du suivi mutuel', async () => {
    const viewer = await onboardUser('v');
    const owner = await sharer({ visibility: 'friends' });
    expect(await nearbyIds(viewer)).not.toContain(owner.userId);
    await befriend(viewer, owner);
    expect(await nearbyIds(viewer)).toContain(owner.userId);
    expect((await call(viewer.token, 'DELETE', `/api/users/${owner.userId}/follow`)).status).toBe(200);
    expect(await nearbyIds(viewer)).not.toContain(owner.userId);
  });

  it('friends_of_friends : visible pour l’ami d’un ami, pas pour un inconnu', async () => {
    const viewer = await onboardUser('v');
    const stranger = await onboardUser('s');
    const bridge = await onboardUser('b');
    const owner = await sharer({ visibility: 'friends_of_friends' });
    await befriend(viewer, bridge);
    await befriend(bridge, owner);
    expect(await nearbyIds(viewer)).toContain(owner.userId);
    expect(await nearbyIds(stranger)).not.toContain(owner.userId);
  });
});

describe('GET /api/location/nearby — refus de sécurité', () => {
  it('un utilisateur bloqué (dans un sens ou dans l’autre) n’apparaît jamais, même en everyone et suivi mutuel', async () => {
    const viewer = await onboardUser('v');
    const blockedByViewer = await sharer({ visibility: 'everyone' });
    const blockerOfViewer = await sharer({ visibility: 'everyone' });
    await befriend(viewer, blockedByViewer);
    await befriend(viewer, blockerOfViewer);
    expect(await nearbyIds(viewer)).toEqual(expect.arrayContaining([blockedByViewer.userId, blockerOfViewer.userId]));

    expect((await call(viewer.token, 'POST', `/api/safety/users/${blockedByViewer.userId}/block`)).status).toBe(201);
    expect((await call(blockerOfViewer.token, 'POST', `/api/safety/users/${viewer.userId}/block`)).status).toBe(201);
    const ids = await nearbyIds(viewer);
    expect(ids).not.toContain(blockedByViewer.userId);
    expect(ids).not.toContain(blockerOfViewer.userId);
  });

  it('le mode fantôme masque, même un suivi mutuel en everyone ; le désactiver rend visible', async () => {
    const viewer = await onboardUser('v');
    const owner = await sharer({ visibility: 'everyone' });
    await befriend(viewer, owner);
    expect(await nearbyIds(viewer)).toContain(owner.userId);
    await call(owner.token, 'PATCH', '/api/location/settings', { ghostMode: true });
    expect(await nearbyIds(viewer)).not.toContain(owner.userId);
    await call(owner.token, 'PATCH', '/api/location/settings', { ghostMode: false });
    expect(await nearbyIds(viewer)).toContain(owner.userId);
  });

  it('un partage expiré masque ; une expiration future ne masque pas', async () => {
    const viewer = await onboardUser('v');
    const expired = await sharer({ visibility: 'everyone', expiresAt: new Date(Date.now() - 60_000).toISOString() });
    const future = await sharer({ visibility: 'everyone', expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
    const ids = await nearbyIds(viewer);
    expect(ids).not.toContain(expired.userId);
    expect(ids).toContain(future.userId);
  });

  it('partage désactivé : disparaît de la carte (coordonnées effacées)', async () => {
    const viewer = await onboardUser('v');
    const owner = await sharer({ visibility: 'everyone' });
    expect(await nearbyIds(viewer)).toContain(owner.userId);
    expect((await call(owner.token, 'PATCH', '/api/location/settings', { sharingEnabled: false })).status).toBe(200);
    expect(await nearbyIds(viewer)).not.toContain(owner.userId);
  });

  it('au-delà de 50 km : absent, même en everyone et suivi mutuel', async () => {
    const viewer = await onboardUser('v');
    const far = await sharer({ visibility: 'everyone' }, FAR);
    const near = await sharer({ visibility: 'everyone' });
    await befriend(viewer, far);
    const ids = await nearbyIds(viewer);
    expect(ids).not.toContain(far.userId);
    expect(ids).toContain(near.userId);
  });

  it('le demandeur ne se voit jamais lui-même', async () => {
    const me = await sharer({ visibility: 'everyone' });
    expect(await nearbyIds(me)).not.toContain(me.userId);
  });

  it('lat/lon = centre d’exploration : recherche ailleurs sans écrire de position ni activer le partage', async () => {
    const viewer = await onboardUser('v'); // pas de partage, pas de coordonnées
    const owner = await sharer({ visibility: 'everyone' }); // Cotonou
    const [before] = await db.select().from(schema.users).where(eq(schema.users.id, viewer.userId));
    const res = await call(viewer.token, 'GET', `/api/location/nearby?lat=${ORIGIN.latitude}&lon=${ORIGIN.longitude}`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { people: Array<{ id: string }> }).people.map((p) => p.id)).toContain(owner.userId);
    const [after] = await db.select().from(schema.users).where(eq(schema.users.id, viewer.userId));
    expect({ lat: after!.latitude, lon: after!.longitude, sharing: after!.locationSharingEnabled })
      .toEqual({ lat: before!.latitude, lon: before!.longitude, sharing: before!.locationSharingEnabled });
    // Sans centre d'exploration, le lecteur sans partage ne voit toujours rien.
    const empty = await call(viewer.token, 'GET', '/api/location/nearby');
    expect(((await empty.json()) as { people: unknown[] }).people).toEqual([]);
  }, 120_000);

  it('sans authentification : 401', async () => {
    const res = await testRequest(app, `/api/location/nearby?lat=${ORIGIN.latitude}&lon=${ORIGIN.longitude}`);
    expect(res.status).toBe(401);
  });
});

describe('GET /api/location/nearby — audience', () => {
  it('selected : seuls les suivis mutuels listés voient ; un suivi mutuel non listé et un inconnu non', async () => {
    const listed = await onboardUser('l');
    const notListed = await onboardUser('n');
    const stranger = await onboardUser('s');
    const owner = await sharer({ visibility: 'nearby', audienceMode: 'selected' });
    await befriend(owner, listed);
    await befriend(owner, notListed);
    expect((await call(owner.token, 'PUT', '/api/location/audience', { memberIds: [listed.userId] })).status).toBe(200);
    expect(await nearbyIds(listed)).toContain(owner.userId);
    expect(await nearbyIds(notListed)).not.toContain(owner.userId);
    expect(await nearbyIds(stranger)).not.toContain(owner.userId);
  });

  it('selected : un ancien suivi mutuel n’y a plus accès', async () => {
    const listed = await onboardUser('l');
    const owner = await sharer({ visibility: 'nearby', audienceMode: 'selected' });
    await befriend(owner, listed);
    await call(owner.token, 'PUT', '/api/location/audience', { memberIds: [listed.userId] });
    expect(await nearbyIds(listed)).toContain(owner.userId);
    expect((await call(owner.token, 'DELETE', `/api/users/${listed.userId}/follow`)).status).toBe(200);
    expect(await nearbyIds(listed)).not.toContain(owner.userId);
  });

  it('selected : un suivi mutuel listé puis bloqué n’y a plus accès', async () => {
    const listed = await onboardUser('l');
    const owner = await sharer({ visibility: 'nearby', audienceMode: 'selected' });
    await befriend(owner, listed);
    await call(owner.token, 'PUT', '/api/location/audience', { memberIds: [listed.userId] });
    await call(owner.token, 'POST', `/api/safety/users/${listed.userId}/block`);
    expect(await nearbyIds(listed)).not.toContain(owner.userId);
  });

  it('except : tous ceux que la visibilité autorise, sauf les listés', async () => {
    const excluded = await onboardUser('x');
    const other = await onboardUser('o');
    const owner = await sharer({ visibility: 'nearby', audienceMode: 'except' });
    await befriend(owner, excluded);
    expect((await call(owner.token, 'PUT', '/api/location/audience', { memberIds: [excluded.userId] })).status).toBe(200);
    expect(await nearbyIds(excluded)).not.toContain(owner.userId);
    expect(await nearbyIds(other)).toContain(owner.userId);
  });

  it('nobody l’emporte sur toute audience', async () => {
    const listed = await onboardUser('l');
    const owner = await sharer({ visibility: 'nobody', audienceMode: 'selected' });
    await befriend(owner, listed);
    await call(owner.token, 'PUT', '/api/location/audience', { memberIds: [listed.userId] });
    expect(await nearbyIds(listed)).not.toContain(owner.userId);
  });
});
