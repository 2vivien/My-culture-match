// Test d'intégration F9 — nécessite Postgres + Redis. Harness aligné sur people-nearby-matrix :
// insertion DB + session signée (l'OTP est limité et trop lent pour créer plusieurs comptes ici).
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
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
import { notifyNearbyPeople } from '../../src/modules/location/location.nearby-notify.service';

const app = createApp();

const unique = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;

async function onboardUser(prefix = 'nn'): Promise<{ token: string; userId: string }> {
  const tag = `${prefix}${unique()}`;
  const [u] = await db.insert(schema.users).values({
    email: `${tag}@example.com`, name: 'Awa', username: tag, avatarSeed: 'seed',
    gender: 'female', seeking: 'friendship', birthdate: new Date('1995-06-15'),
    roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
    languages: ['fr', 'fon'], country: 'Bénin', intention: 'dating',
    profileCompleted: true, acceptedTermsAt: new Date(),
  }).returning({ id: schema.users.id });
  return { token: await createSession(u!.id), userId: u!.id };
}

const authed = (token: string, method = 'GET') => ({
  method,
  headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
});
const authedJson = (token: string, body: unknown, method = 'POST') => ({
  method,
  headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify(body),
});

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

type Notif = { id: string; type: string; action: string | null; metadata: unknown; target: string | null; user: { id: string } };
type User = { token: string; userId: string };
const coords = { latitude: 6.37, longitude: 2.39 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function becomeCompanions(a: User, b: User) {
  // « Ami » = abonnement mutuel accepté (follows ACCEPTED dans les deux sens).
  // Les comptes de test sont publics, donc `follow` est accepté immédiatement.
  await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));
  await testRequest(app, `/api/users/${a.userId}/follow`, authed(b.token, 'POST'));
}

/** Position partagée (consentement explicite) puis, si demandé, opt-in à la notification. */
async function share(u: User, optIn: boolean) {
  await testRequest(app, '/api/users/me/location', authedJson(u.token, { ...coords, enabled: true, consent: true }, 'PATCH'));
  if (optIn) await testRequest(app, '/api/location/nearby-notify', authedJson(u.token, { enabled: true }, 'PATCH'));
}

/** Le heartbeat répond tout de suite ; l'envoi est asynchrone : on laisse le temps au balayage. */
async function heartbeat(u: User) {
  await redis.del(`nearby:notif:scan:${u.userId}`);
  const res = await testRequest(app, '/api/location/heartbeat', authedJson(u.token, coords));
  await sleep(800);
  return res;
}

const nearbyNotifs = async (u: User) => {
  const res = await testRequest(app, '/api/notifications?limit=50', authed(u.token));
  const body = (await res.json()) as { notifications?: Notif[] };
  if (!body.notifications) throw new Error(`notifications ${res.status}: ${JSON.stringify(body)}`);
  return body.notifications.filter((n) => n.action === 'nearby_person');
};

describe('F9 — notification « près de toi » (opt-in, plafonnée)', () => {
  it('réglage désactivé par défaut ; exige un booléen explicite', async () => {
    const u = await onboardUser('nn');
    const get = async () => (await (await testRequest(app, '/api/location/nearby-notify', authed(u.token))).json()) as { nearbyNotify: boolean };
    expect((await get()).nearbyNotify).toBe(false);
    expect((await testRequest(app, '/api/location/nearby-notify', authedJson(u.token, {}, 'PATCH'))).status).toBe(400);
    expect((await testRequest(app, '/api/location/nearby-notify', authedJson(u.token, { enabled: 'yes' }, 'PATCH'))).status).toBe(400);
    expect((await get()).nearbyNotify).toBe(false);
    expect((await testRequest(app, '/api/location/nearby-notify', authedJson(u.token, { enabled: true }, 'PATCH'))).status).toBe(200);
    expect((await get()).nearbyNotify).toBe(true);
  });

  it('sans opt-in du destinataire : aucune notification', async () => {
    const a = await onboardUser('nn');
    const b = await onboardUser('nn');
    await becomeCompanions(a, b);
    await share(b, false);
    await share(a, true);
    await heartbeat(a);
    expect(await nearbyNotifs(b)).toHaveLength(0);
  });

  it('opt-in + suivi mutuel visible : une notification, sans distance ni position ; pas de doublon sur la paire', async () => {
    const a = await onboardUser('nn');
    const b = await onboardUser('nn');
    await becomeCompanions(a, b);
    await share(b, true);
    await share(a, false);
    await heartbeat(a);
    const first = await nearbyNotifs(b);
    expect(first).toHaveLength(1);
    expect(first[0]!.user.id).toBe(a.userId);
    expect(first[0]!.metadata ?? null).toBeNull();
    expect(JSON.stringify(first[0])).not.toMatch(/latitude|longitude|distance|\bkm\b/i);

    await heartbeat(a);
    expect(await nearbyNotifs(b)).toHaveLength(1);
  });

  it('un émetteur en mode fantôme n’émet rien (heartbeat refusé)', async () => {
    const a = await onboardUser('nn');
    const b = await onboardUser('nn');
    await becomeCompanions(a, b);
    await share(b, true);
    await share(a, false);
    await testRequest(app, '/api/location/settings', authedJson(a.token, { ghostMode: true }, 'PATCH'));
    const res = await heartbeat(a);
    expect(res.status).toBe(403);
    expect(await nearbyNotifs(b)).toHaveLength(0);
  });

  it('un émetteur invisible pour le destinataire (visibilité « nobody ») n’émet rien', async () => {
    const a = await onboardUser('nn');
    const b = await onboardUser('nn');
    await becomeCompanions(a, b);
    await share(b, true);
    await share(a, false);
    await testRequest(app, '/api/location/settings', authedJson(a.token, { visibility: 'nobody' }, 'PATCH'));
    await heartbeat(a);
    expect(await nearbyNotifs(b)).toHaveLength(0);
  });

  it('un blocage supprime la notification', async () => {
    const a = await onboardUser('nn');
    const b = await onboardUser('nn');
    await becomeCompanions(a, b);
    await share(b, true);
    await share(a, false);
    await testRequest(app, `/api/safety/users/${a.userId}/block`, authed(b.token, 'POST'));
    await heartbeat(a);
    expect(await nearbyNotifs(b)).toHaveLength(0);
  });

  it('au plus 3 notifications par destinataire et par jour', async () => {
    const b = await onboardUser('nn');
    await share(b, true);
    const emitters: User[] = [];
    for (let i = 0; i < 4; i += 1) {
      const e = await onboardUser('nn');
      await becomeCompanions(e, b);
      await share(e, false);
      emitters.push(e);
    }
    for (const e of emitters) await heartbeat(e);
    expect(await nearbyNotifs(b)).toHaveLength(3);
  });

  it('émetteur périmé : aucune notification créée (partage et coordonnées conservés)', async () => {
    const a = await onboardUser();
    const b = await onboardUser();
    await becomeCompanions(a, b);
    await share(b, true);
    await share(a, false);
    await redis.del(`nearby:notif:scan:${a.userId}`);
    await db.update(schema.users).set({ locationUpdatedAt: new Date(Date.now() - 5 * 60 * 1000 - 1000) }).where(eq(schema.users.id, a.userId));
    expect(await notifyNearbyPeople(a.userId, coords.latitude, coords.longitude)).toBe(0);
    expect(await nearbyNotifs(b)).toHaveLength(0);
    const [row] = await db.select({ sharing: schema.users.locationSharingEnabled, lat: schema.users.latitude }).from(schema.users).where(eq(schema.users.id, a.userId));
    expect(row).toMatchObject({ sharing: true, lat: coords.latitude });
  });
});
