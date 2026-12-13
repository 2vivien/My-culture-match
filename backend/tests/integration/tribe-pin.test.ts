import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';

/**
 * Épinglage d'annonce (issue #182) — POST/DELETE `/api/tribes/:id/posts/:postId/pin`.
 * Règles : modérateur/owner uniquement, et réservé au type `announcement`.
 */

const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

const auth = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });
const json = async <T>(res: Response) => (await res.json()) as T;

async function getOtpCode(email: string): Promise<string> {
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error(`OTP introuvable pour ${email}`);
  return (JSON.parse(raw) as { code: string }).code;
}

async function login(prefix = 'pin'): Promise<string> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.80.${Math.floor(Math.random() * 200)}.1`;
  await testRequest(app, '/api/auth/send-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email }),
  });
  const code = await getOtpCode(email);
  const res = await testRequest(app, '/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email, code }),
  });
  return ((await res.json()) as { token: string }).token;
}

const meId = async (token: string) =>
  (await json<{ id: string }>(await testRequest(app, '/api/users/me', { headers: auth(token) }))).id;

async function createTribe(token: string): Promise<string> {
  const res = await testRequest(app, '/api/tribes', {
    method: 'POST',
    headers: auth(token),
    body: JSON.stringify({
      name: `Annonces ${unique()}`,
      tag: `ann-${unique()}`,
      topic: 'traditions',
      description: 'Tribu pour tester l’épinglage.',
      rules: [
        { title: 'Respect', description: 'Pas d’insultes' },
        { title: 'Annonces', description: 'Annonces réservées aux modérateurs' },
      ],
    }),
  });
  expect([200, 201]).toContain(res.status);
  return (await json<{ id: string }>(res)).id;
}

async function createTribePost(token: string, tribeId: string, type: string, title: string): Promise<string> {
  const res = await testRequest(app, `/api/tribes/${tribeId}/posts`, {
    method: 'POST',
    headers: auth(token),
    body: JSON.stringify({ type, title, body: `Contenu ${title}` }),
  });
  expect(res.status, `create ${type}`).toBe(201);
  return (await json<{ id: string }>(res)).id;
}

const pin = (token: string, tribeId: string, postId: string, pinned: boolean) =>
  testRequest(app, `/api/tribes/${tribeId}/posts/${postId}/pin`, { method: pinned ? 'POST' : 'DELETE', headers: auth(token) });

const listPosts = async (token: string, tribeId: string) =>
  json<{ posts: Array<{ id: string; pinned?: boolean }> }>(
    await testRequest(app, `/api/tribes/${tribeId}/posts?sort=new`, { headers: auth(token) }),
  );

beforeAll(async () => {
  await redis.flushall();
});

afterAll(async () => {
  await redis.flushall();
  await closeFeedFanoutQueue();
  await closeSearchQueue();
  await closeEmbeddingQueue();
  await redis.quit();
});

describe('Community V2 — épinglage d’annonce', () => {
  it('un modérateur épingle puis désépingle une annonce (triée en tête)', async () => {
    const owner = await login('pin-own');
    const tribeId = await createTribe(owner);
    const older = await createTribePost(owner, tribeId, 'Text', 'Post ancien');
    const announcement = await createTribePost(owner, tribeId, 'announcement', 'Annonce importante');

    const res = await pin(owner, tribeId, announcement, true);
    expect(res.status).toBe(200);
    expect(await json<{ pinned: boolean }>(res)).toMatchObject({ pinned: true });

    const afterPin = await listPosts(owner, tribeId);
    const pinnedPost = afterPin.posts.find((p) => p.id === announcement);
    expect(pinnedPost?.pinned).toBe(true);
    // L'annonce épinglée passe devant le post plus ancien.
    expect(afterPin.posts[0]?.id).toBe(announcement);
    expect(afterPin.posts.some((p) => p.id === older)).toBe(true);

    const unpin = await pin(owner, tribeId, announcement, false);
    expect(unpin.status).toBe(200);
    expect(await json<{ pinned: boolean }>(unpin)).toMatchObject({ pinned: false });
    expect((await listPosts(owner, tribeId)).posts.find((p) => p.id === announcement)?.pinned).toBe(false);
  });

  it('un membre non modérateur ne peut pas épingler (403)', async () => {
    const owner = await login('pin-own');
    const member = await login('pin-mem');
    const tribeId = await createTribe(owner);
    await testRequest(app, `/api/tribes/${tribeId}/join`, { method: 'POST', headers: auth(member) });
    await testRequest(app, `/api/tribes/${tribeId}/join-requests/${await meId(member)}/approve`, {
      method: 'POST',
      headers: auth(owner),
    });
    const announcement = await createTribePost(owner, tribeId, 'announcement', 'Annonce modération');

    const res = await pin(member, tribeId, announcement, true);
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('TRIBE_MODERATOR_REQUIRED');
  });

  it('seules les annonces peuvent être épinglées (400)', async () => {
    const owner = await login('pin-own');
    const tribeId = await createTribe(owner);
    const text = await createTribePost(owner, tribeId, 'Text', 'Simple discussion');

    const res = await pin(owner, tribeId, text, true);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('PIN_ANNOUNCEMENT_ONLY');
  });
});
