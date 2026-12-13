import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function getOtpCode(email: string): Promise<string> {
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error(`OTP introuvable pour ${email}`);
  return (JSON.parse(raw) as { code: string }).code;
}

async function onboardUser(prefix: string): Promise<{ token: string; userId: string }> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.31.${Math.floor(Math.random() * 200)}.1`;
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

  await testRequest(app, '/api/onboarding', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      email,
      name: 'Awa',
      username: `awa${unique()}`,
      avatarSeed: 'seed',
      gender: 'female',
      seeking: 'friendship',
      birthdate: '1995-06-15',
      roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
      languages: ['fr', 'fon'],
      intention: 'dating',
      acceptedTermsAt: new Date().toISOString(),
    }),
  });

  const me = await testRequest(app, '/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
  const body = (await me.json()) as { id: string };
  return { token, userId: body.id };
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

async function setPrivate(token: string): Promise<void> {
  const res = await testRequest(app, '/api/follows/me/privacy', authedJson(token, { isPrivate: true }, 'PATCH'));
  expect(res.status).toBe(200);
}

// Sous app.request il n'y a pas d'IP pair : tous les envois d'OTP comptent pour « unknown »,
// plafonné à 10/h. On remet ce compteur à zéro pour que chaque test puisse créer ses comptes.
beforeEach(async () => { await redis.del('otp:send:ip:unknown'); });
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

describe('MP11 — Notifications', () => {
  it('une demande de suivi crée une notification pour le destinataire', async () => {
    const a = await onboardUser('notif');
    const b = await onboardUser('notif');
    await setPrivate(b.token);

    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));

    const res = await testRequest(app, '/api/notifications', authed(b.token));
    expect(res.status).toBe(200);
    const { notifications } = (await res.json()) as {
      notifications: Array<{ id: string; type: string; action: string | null; user: { id: string } }>;
      nextCursor: string | null;
    };
    const mine = notifications.find(
      (n) => n.type === 'request' && n.action === 'follow_request' && n.user.id === a.userId,
    );
    expect(mine).toBeDefined();

    const unread = await testRequest(app, '/api/notifications/unread-count', authed(b.token));
    expect(((await unread.json()) as { unreadCount: number }).unreadCount).toBeGreaterThan(0);
  });

  it('refuser via la notification ne crée pas de suivi', async () => {
    const a = await onboardUser('notif');
    const b = await onboardUser('notif');
    await setPrivate(b.token);
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));

    const res = await testRequest(app, '/api/notifications', authed(b.token));
    const { notifications } = (await res.json()) as {
      notifications: Array<{ id: string; type: string; action: string | null; user: { id: string } }>;
      nextCursor: string | null;
    };
    const request = notifications.find(
      (n) => n.type === 'request' && n.action === 'follow_request' && n.user.id === a.userId,
    );
    expect(request).toBeDefined();

    const decline = await testRequest(app, `/api/notifications/${request!.id}/decline`, authed(b.token, 'POST'));
    expect(decline.status).toBe(200);

    const state = await testRequest(app, `/api/follows/status/${b.userId}`, authed(a.token));
    expect(await state.json()).toMatchObject({ status: 'NONE' });
  });

  it('PATCH isUnread + read-all décrémentent le badge', async () => {
    const a = await onboardUser('notif');
    const b = await onboardUser('notif');
    await setPrivate(b.token);
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));

    const res = await testRequest(app, '/api/notifications', authed(b.token));
    const { notifications } = (await res.json()) as {
      notifications: Array<{ id: string }>;
      nextCursor: string | null;
    };
    const id = notifications[0]!.id;

    const patch = await testRequest(app, `/api/notifications/${id}`, authedJson(b.token, { isUnread: false }, 'PATCH'));
    expect(patch.status).toBe(200);

    const after = await testRequest(app, '/api/notifications/unread-count', authed(b.token));
    expect(((await after.json()) as { unreadCount: number }).unreadCount).toBe(0);
  });

  it('read-all marque tout lu', async () => {
    const a = await onboardUser('notif');
    const b = await onboardUser('notif');
    await setPrivate(b.token);
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));

    const res = await testRequest(app, '/api/notifications/read-all', authed(b.token, 'POST'));
    expect(res.status).toBe(200);

    const after = await testRequest(app, '/api/notifications/unread-count', authed(b.token));
    expect(((await after.json()) as { unreadCount: number }).unreadCount).toBe(0);
  });

  it('accepte une demande d’abonnement depuis sa notification', async () => {
    const a = await onboardUser('notif');
    const b = await onboardUser('notif');
    await testRequest(app, '/api/follows/me/privacy', authedJson(b.token, { isPrivate: true }, 'PATCH'));
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));

    const res = await testRequest(app, '/api/notifications', authed(b.token));
    const { notifications } = (await res.json()) as {
      notifications: Array<{ id: string; type: string; action: string | null; user: { id: string } }>;
      nextCursor: string | null;
    };
    const followNotification = notifications.find(
      (n) => n.type === 'request' && n.action === 'follow_request' && n.user.id === a.userId,
    );
    expect(followNotification).toBeDefined();

    const accept = await testRequest(app, 
      `/api/notifications/${followNotification!.id}/accept`,
      authed(b.token, 'POST'),
    );
    expect(accept.status).toBe(200);

    const followers = await testRequest(app, `/api/follows/followers/${b.userId}`, authed(b.token));
    const list = (await followers.json()) as { items: Array<{ id: string }> };
    expect(list.items.some((u) => u.id === a.userId)).toBe(true);
  });

  it('n’insère qu’une notification pour deux appels concurrents', async () => {
    const a = await onboardUser('notif');
    const b = await onboardUser('notif');
    const created = await testRequest(app, '/api/posts', authedJson(b.token, { type: 'Text', title: 'Concurrent day', body: 'une belle post' }));
    const post = (await created.json()) as { id: string };

    await Promise.all([
      testRequest(app, `/api/posts/${post.id}/like`, authed(a.token, 'POST')),
      testRequest(app, `/api/posts/${post.id}/like`, authed(a.token, 'POST')),
    ]);

    const res = await testRequest(app, '/api/notifications', authed(b.token));
    const { notifications } = (await res.json()) as {
      notifications: Array<{ type: string; user: { id: string } }>;
      nextCursor: string | null;
    };
    expect(notifications.filter((n) => n.type === 'like' && n.user.id === a.userId)).toHaveLength(1);
  });

  it('expose un curseur stable pour charger les notifications suivantes', async () => {
    const a = await onboardUser('notif');
    const c = await onboardUser('notif');
    const b = await onboardUser('notif');
    await setPrivate(b.token);
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(c.token, 'POST'));

    const first = await testRequest(app, '/api/notifications?limit=1', authed(b.token));
    const page1 = (await first.json()) as {
      notifications: Array<{ id: string }>;
      nextCursor: string | null;
    };
    expect(page1.notifications).toHaveLength(1);
    expect(page1.nextCursor).toMatch(/\|/);

    const second = await testRequest(app, 
      `/api/notifications?limit=1&cursor=${encodeURIComponent(page1.nextCursor!)}`,
      authed(b.token),
    );
    const page2 = (await second.json()) as {
      notifications: Array<{ id: string }>;
      nextCursor: string | null;
    };
    expect(page2.notifications).toHaveLength(1);
    expect(page2.notifications[0]?.id).not.toBe(page1.notifications[0]?.id);
  });

  it('un like sur un post crée une notification groupée (déduplication 1h)', async () => {
    const a = await onboardUser('notif');
    const b = await onboardUser('notif');

    const create = await testRequest(app, '/api/posts', authedJson(b.token, { type: 'Text', title: 'Yamato day', body: 'une belle post japonaise' }));
    const post = (await create.json()) as { id: string };

    await testRequest(app, `/api/posts/${post.id}/like`, authed(a.token, 'POST'));
    await testRequest(app, `/api/posts/${post.id}/like`, authed(a.token, 'POST'));

    const res = await testRequest(app, '/api/notifications', authed(b.token));
    const { notifications } = (await res.json()) as {
      notifications: Array<{ id: string; type: string; user: { id: string } }>;
      nextCursor: string | null;
    };
    const likes = notifications.filter((n) => n.type === 'like' && n.user.id === a.userId);
    expect(likes.length).toBe(1);
  });
});
