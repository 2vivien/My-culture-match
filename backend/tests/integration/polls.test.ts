import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';

const app = createApp();

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function getOtpCode(email: string): Promise<string> {
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error(`OTP introuvable pour ${email}`);
  return (JSON.parse(raw) as { code: string }).code;
}

async function login(prefix = 'poll'): Promise<string> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.70.${Math.floor(Math.random() * 200)}.1`;
  await app.request('/api/auth/send-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email }),
  });
  const code = await getOtpCode(email);
  const res = await app.request('/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email, code }),
  });
  return ((await res.json()) as { token: string }).token;
}

interface CreatePollOverrides {
  pollClosesAt?: string;
  pollOptions?: string[];
}

async function createPoll(token: string, overrides: CreatePollOverrides = {}): Promise<string> {
  const res = await app.request('/api/posts', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      type: 'poll',
      title: 'Sondage culture',
      pollQuestion: 'Quelle culture te fascine le plus ?',
      pollOptions: overrides.pollOptions ?? ['Japon', 'Brésil', 'Sénégal'],
      ...(overrides.pollClosesAt ? { pollClosesAt: overrides.pollClosesAt } : {}),
    }),
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

async function vote(token: string, postId: string, optionIndex: number) {
  return app.request(`/api/posts/${postId}/poll/vote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ optionIndex }),
  });
}

async function results(token: string, postId: string) {
  return app.request(`/api/posts/${postId}/poll/results`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

interface PollResultsBody {
  question: string;
  options: Array<{ index: number; text: string; votes: number; percentage: number }>;
  totalVotes: number;
  closed: boolean;
  myVote: number | null;
}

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

describe('Community V2 — sondages', () => {
  it('persiste le sondage à la création et renvoie des résultats vides', async () => {
    const token = await login();
    const postId = await createPoll(token);

    const res = await results(token, postId);
    expect(res.status).toBe(200);
    const body = (await res.json()) as PollResultsBody;
    expect(body.question).toBe('Quelle culture te fascine le plus ?');
    expect(body.options.map((o) => o.text)).toEqual(['Japon', 'Brésil', 'Sénégal']);
    expect(body.totalVotes).toBe(0);
    expect(body.myVote).toBeNull();
    expect(body.closed).toBe(false);
  });

  it('enregistre un vote puis le remplace (un seul vote par utilisateur)', async () => {
    const token = await login();
    const postId = await createPoll(token);

    const first = await vote(token, postId, 1);
    expect(first.status).toBe(200);
    const afterFirst = (await first.json()) as PollResultsBody;
    expect(afterFirst.totalVotes).toBe(1);
    expect(afterFirst.myVote).toBe(1);
    expect(afterFirst.options[1]?.votes).toBe(1);

    // Revoter ne crée pas un second vote : l'option est remplacée.
    const second = await vote(token, postId, 2);
    expect(second.status).toBe(200);
    const afterSecond = (await second.json()) as PollResultsBody;
    expect(afterSecond.totalVotes).toBe(1);
    expect(afterSecond.myVote).toBe(2);
    expect(afterSecond.options[1]?.votes).toBe(0);
    expect(afterSecond.options[2]?.votes).toBe(1);
  });

  it('agrège les votes de plusieurs utilisateurs dans les résultats', async () => {
    const alice = await login('alice');
    const bob = await login('bob');
    const postId = await createPoll(alice);

    await vote(alice, postId, 0);
    await vote(bob, postId, 0);
    await vote(bob, postId, 2); // Bob change d'avis.

    const res = await results(alice, postId);
    const body = (await res.json()) as PollResultsBody;
    expect(body.totalVotes).toBe(2);
    expect(body.options[0]?.votes).toBe(1);
    expect(body.options[2]?.votes).toBe(1);
    expect(body.myVote).toBe(0);
  });

  it('refuse un index d’option hors bornes (400)', async () => {
    const token = await login();
    const postId = await createPoll(token);
    const res = await vote(token, postId, 3);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('POLL_OPTION_INVALID');
  });

  it('refuse le vote quand le sondage est clos (400)', async () => {
    const token = await login();
    const postId = await createPoll(token, { pollClosesAt: new Date(Date.now() - 60_000).toISOString() });
    const res = await vote(token, postId, 0);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('POLL_CLOSED');

    const after = await results(token, postId);
    expect(after.status).toBe(200);
    const afterBody = (await after.json()) as PollResultsBody;
    expect(afterBody.closed).toBe(true);
    expect(afterBody.totalVotes).toBe(0);
  });

  it('renvoie 404 pour un post sans sondage', async () => {
    const token = await login();
    const res = await app.request('/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'Text', title: 'Sans sondage', body: 'Contenu simple.' }),
    });
    const { id } = (await res.json()) as { id: string };

    const voteRes = await vote(token, id, 0);
    expect(voteRes.status).toBe(404);
    expect(((await voteRes.json()) as { error: { code: string } }).error.code).toBe('POLL_NOT_FOUND');

    const resultRes = await results(token, id);
    expect(resultRes.status).toBe(404);
  });
});
