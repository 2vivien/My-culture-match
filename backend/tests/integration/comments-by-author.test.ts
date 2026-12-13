import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

async function onboardUser(): Promise<{ token: string; userId: string }> {
  const email = `cba-${unique()}@example.com`;
  const ip = `10.40.${Math.floor(Math.random() * 200)}.1`;
  const headers = { 'content-type': 'application/json', 'x-forwarded-for': ip };
  await testRequest(app, '/api/auth/send-otp', { method: 'POST', headers, body: JSON.stringify({ email }) });
  const code = await getOtpCode(email);
  const verify = await testRequest(app, '/api/auth/verify-otp', { method: 'POST', headers, body: JSON.stringify({ email, code }) });
  const { token } = (await verify.json()) as { token: string };
  await testRequest(app, '/api/onboarding', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      email,
      name: 'Lamine',
      username: `lamine${unique()}`,
      avatarSeed: 'seed',
      gender: 'male',
      seeking: 'friendship',
      birthdate: '1995-06-15',
      roots: { country: 'Sénégal', region: 'Dakar', ethnicity: 'Wolof', village: 'Dakar' },
      languages: ['fr', 'wo'],
      intention: 'friendship',
      acceptedTermsAt: new Date().toISOString(),
    }),
  });
  const me = await testRequest(app, '/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
  const { id } = (await me.json()) as { id: string };
  return { token, userId: id };
}

const authed = (token: string, method = 'GET') => ({
  method,
  headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
});
const authedPost = (token: string, body: unknown) => ({ ...authed(token, 'POST'), body: JSON.stringify(body) });

async function createPost(token: string, title: string): Promise<string> {
  const res = await testRequest(app, '/api/posts', authedPost(token, { type: 'Text', title, body: 'Contenu' }));
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

async function comment(token: string, postId: string, text: string): Promise<void> {
  const res = await testRequest(app, `/api/posts/${postId}/comments`, authedPost(token, { text }));
  expect(res.status).toBe(201);
}

beforeAll(async () => { await redis.flushall(); });
afterAll(async () => {
  await redis.flushall();
  await closeFeedFanoutQueue();
  await closeSearchQueue();
  await closeEmbeddingQueue();
  await closeCountersFlushQueue();
  await redis.quit();
});

describe('GET /api/posts/comments/by-author/:userId', () => {
  it('inclut les commentaires sur les posts d’autres membres', async () => {
    const commenter = await onboardUser();
    const other = await onboardUser();
    const viewer = await onboardUser();
    const ownPost = await createPost(commenter.token, 'Mon post');
    const otherPost = await createPost(other.token, 'Post d’un autre membre');
    await comment(commenter.token, ownPost, 'Sur mon propre post');
    await comment(commenter.token, otherPost, 'Sur le post d’un autre');

    const res = await testRequest(app, 
      `/api/posts/comments/by-author/${commenter.userId}?limit=20`,
      authed(viewer.token),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      comments: Array<{ text: string; postId: string; postTitle: string }>;
      nextCursor: string | null;
    };
    expect(body.comments.map((c) => c.text)).toEqual(
      expect.arrayContaining(['Sur mon propre post', 'Sur le post d’un autre']),
    );
    expect(body.comments.find((c) => c.text === 'Sur le post d’un autre')?.postId).toBe(otherPost);
    expect(body.nextCursor).toBeNull();
  });

  it('ne renvoie que les commentaires de l’auteur demandé', async () => {
    const commenter = await onboardUser();
    const other = await onboardUser();
    const post = await createPost(commenter.token, 'Post partagé');
    await comment(commenter.token, post, 'Le sien');
    await comment(other.token, post, 'Pas le sien');

    const res = await testRequest(app, 
      `/api/posts/comments/by-author/${commenter.userId}?limit=20`,
      authed(other.token),
    );
    const body = (await res.json()) as { comments: Array<{ text: string }> };
    expect(body.comments.map((c) => c.text)).toEqual(['Le sien']);
  });
});
