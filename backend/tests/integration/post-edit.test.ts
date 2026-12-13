import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';

/**
 * PATCH /api/posts/:id — édition par l'auteur (issue #182).
 * Vérifie aussi la protection des votes existants lors de l'édition d'un sondage.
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

async function login(prefix = 'edit'): Promise<string> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.90.${Math.floor(Math.random() * 200)}.1`;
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

async function createPost(token: string, body: Record<string, unknown>): Promise<string> {
  const res = await testRequest(app, '/api/posts', {
    method: 'POST',
    headers: auth(token),
    body: JSON.stringify({ title: 'Titre initial', body: 'Contenu initial', ...body }),
  });
  expect(res.status, 'create post').toBe(201);
  return (await json<{ id: string }>(res)).id;
}

const patch = (token: string, postId: string, body: Record<string, unknown>) =>
  testRequest(app, `/api/posts/${postId}`, { method: 'PATCH', headers: auth(token), body: JSON.stringify(body) });

const vote = (token: string, postId: string, optionIndex: number) =>
  testRequest(app, `/api/posts/${postId}/poll/vote`, { method: 'POST', headers: auth(token), body: JSON.stringify({ optionIndex }) });

const results = async (token: string, postId: string) =>
  json<{
    options: Array<{ text: string; votes: number }>;
    totalVotes: number;
    closed: boolean;
  }>(await testRequest(app, `/api/posts/${postId}/poll/results`, { headers: auth(token) }));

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

const meId = async (token: string) =>
  (await json<{ id: string }>(await testRequest(app, '/api/users/me', { headers: auth(token) }))).id;

describe('GET /api/users/:id/posts', () => {
  it('renvoie les publications de l’auteur (onglet Posts du profil)', async () => {
    const token = await login('own');
    const postId = await createPost(token, { type: 'Text' });
    const id = await meId(token);

    const res = await testRequest(app, `/api/users/${id}/posts`, { headers: auth(token) });
    expect(res.status).toBe(200);
    const body = await json<{ posts: Array<{ id: string }> }>(res);
    expect(body.posts.map((p) => p.id)).toContain(postId);
  });
});

describe('Community V2 — édition de publication', () => {
  it('l’auteur modifie le titre et le contenu d’un post Text', async () => {
    const token = await login('own');
    const postId = await createPost(token, { type: 'Text' });

    const res = await patch(token, postId, { title: 'Titre modifié', body: 'Nouveau contenu' });
    expect(res.status).toBe(200);
    const updated = await json<{ title: string; body: string }>(res);
    expect(updated.title).toBe('Titre modifié');
    expect(updated.body).toBe('Nouveau contenu');
  });

  it('un autre utilisateur ne peut pas modifier (403)', async () => {
    const owner = await login('own');
    const other = await login('oth');
    const postId = await createPost(owner, { type: 'Text' });

    const res = await patch(other, postId, { body: 'Intrusion' });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('POST_EDIT_FORBIDDEN');
  });

  it('sondage : modifier le texte d’une option conserve les votes', async () => {
    const token = await login('poll');
    const postId = await createPost(token, {
      type: 'poll',
      title: undefined,
      body: undefined,
      pollQuestion: 'Quelle culture ?',
      pollOptions: ['Japon', 'Brésil', 'Sénégal'],
    });
    expect((await vote(token, postId, 0)).status).toBe(200);

    const res = await patch(token, postId, {
      pollQuestion: 'Quelle culture te parle ?',
      pollOptions: ['Japon', 'Brésil', 'Sénégal'],
    });
    expect(res.status).toBe(200);

    const after = await results(token, postId);
    expect(after.totalVotes).toBe(1);
    expect(after.options[0]?.votes).toBe(1);
    expect(after.options[1]?.text).toBe('Brésil');
  });

  it('sondage : retirer une option après des votes est refusé (400)', async () => {
    const token = await login('poll');
    const postId = await createPost(token, {
      type: 'poll',
      title: undefined,
      body: undefined,
      pollQuestion: 'Deux options ?',
      pollOptions: ['A', 'B', 'C'],
    });
    expect((await vote(token, postId, 0)).status).toBe(200);

    const res = await patch(token, postId, { pollOptions: ['A', 'B'] });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('POLL_OPTION_LOCKED');

    // Les votes restent intacts après le refus.
    expect((await results(token, postId)).totalVotes).toBe(1);
  });

  it('sondage : refuse de réordonner les options après les premiers votes', async () => {
    const token = await login('poll');
    const postId = await createPost(token, {
      type: 'poll',
      title: undefined,
      body: undefined,
      pollQuestion: 'Ordre stable ?',
      pollOptions: ['Japon', 'Brésil', 'Sénégal'],
    });
    expect((await vote(token, postId, 0)).status).toBe(200);

    const res = await patch(token, postId, {
      pollOptions: ['Brésil', 'Japon', 'Sénégal'],
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('POLL_OPTION_ORDER_LOCKED');

    const after = await results(token, postId);
    expect(after.options.map((o) => o.text)).toEqual(['Japon', 'Brésil', 'Sénégal']);
    expect(after.options[0]?.votes).toBe(1);
  });

  it('sondage : une édition refusée ne modifie pas le post associé', async () => {
    const token = await login('poll');
    const postId = await createPost(token, {
      type: 'poll',
      title: 'Titre conservé',
      body: 'Contenu conservé',
      pollQuestion: 'Options verrouillées ?',
      pollOptions: ['A', 'B', 'C'],
    });
    expect((await vote(token, postId, 0)).status).toBe(200);

    const res = await patch(token, postId, {
      title: 'Titre qui ne doit pas être sauvegardé',
      body: 'Contenu qui ne doit pas être sauvegardé',
      pollOptions: ['A', 'B'],
    });
    expect(res.status).toBe(400);

    const postRes = await testRequest(app, `/api/posts/${postId}`, { headers: auth(token) });
    expect(postRes.status).toBe(200);
    const post = await json<{ title: string; body: string }>(postRes);
    expect(post.title).toBe('Titre conservé');
    expect(post.body).toBe('Contenu conservé');
  });

  it('sondage : retirer une option sans vote est autorisé', async () => {
    const token = await login('poll');
    const postId = await createPost(token, {
      type: 'poll',
      title: undefined,
      body: undefined,
      pollQuestion: 'Sans vote ?',
      pollOptions: ['A', 'B', 'C'],
    });

    const res = await patch(token, postId, { pollOptions: ['A', 'B'] });
    expect(res.status).toBe(200);
    const after = await results(token, postId);
    expect(after.options.map((o) => o.text)).toEqual(['A', 'B']);
  });

  it('sondage clos : édition du sondage refusée (400)', async () => {
    const token = await login('poll');
    const postId = await createPost(token, {
      type: 'poll',
      title: undefined,
      body: undefined,
      pollQuestion: 'Déjà clos ?',
      pollOptions: ['A', 'B'],
      pollClosesAt: new Date(Date.now() - 60_000).toISOString(),
    });

    const res = await patch(token, postId, { pollQuestion: 'Nouvelle question' });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('POLL_CLOSED');
  });
});
