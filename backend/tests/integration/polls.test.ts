import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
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

const auth = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });
const json = async <T>(res: Response) => (await res.json()) as T;
const meId = async (token: string) =>
  (await json<{ id: string }>(await testRequest(app, '/api/users/me', { headers: auth(token) }))).id;

async function createTribe(token: string, overrides: Record<string, unknown> = {}): Promise<string> {
  const res = await testRequest(app, '/api/tribes', {
    method: 'POST',
    headers: auth(token),
    body: JSON.stringify({
      name: `Sondages ${unique()}`,
      tag: `pol-${unique()}`,
      topic: 'traditions',
      description: 'Tribu pour les sondages de test.',
      rules: [
        { title: 'Respect', description: 'Pas d’insultes' },
        { title: 'Authenticité', description: 'Contenus vérifiés' },
      ],
      ...overrides,
    }),
  });
  expect([200, 201]).toContain(res.status);
  return (await json<{ id: string }>(res)).id;
}

interface CreatePollOverrides {
  pollClosesAt?: string;
  pollOptions?: string[];
  tribeId?: string;
}

async function createPoll(token: string, overrides: CreatePollOverrides = {}): Promise<string> {
  const res = await testRequest(app, '/api/posts', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      type: 'poll',
      title: 'Sondage culture',
      pollQuestion: 'Quelle culture te fascine le plus ?',
      pollOptions: overrides.pollOptions ?? ['Japon', 'Brésil', 'Sénégal'],
      ...(overrides.pollClosesAt ? { pollClosesAt: overrides.pollClosesAt } : {}),
      ...(overrides.tribeId ? { tribeId: overrides.tribeId } : {}),
    }),
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

async function vote(token: string, postId: string, optionIndex: number) {
  return testRequest(app, `/api/posts/${postId}/poll/vote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ optionIndex }),
  });
}

async function results(token: string, postId: string) {
  return testRequest(app, `/api/posts/${postId}/poll/results`, {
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
    const res = await testRequest(app, '/api/posts', {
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

describe('Community V2 — accès aux sondages d’une tribu privée', () => {
  async function joinAndApprove(tribeId: string, owner: string, token: string): Promise<void> {
    await testRequest(app, `/api/tribes/${tribeId}/join`, { method: 'POST', headers: auth(token) });
    await testRequest(app, `/api/tribes/${tribeId}/join-requests/${await meId(token)}/approve`, {
      method: 'POST',
      headers: auth(owner),
    });
  }

  async function sanction(tribeId: string, owner: string, target: string, kind: 'mute' | 'ban') {
    return testRequest(app, `/api/tribes/${tribeId}/sanctions`, {
      method: 'POST',
      headers: auth(owner),
      body: JSON.stringify({ userId: await meId(target), kind, reason: 'test' }),
    });
  }

  it('non-membre : vote et résultats refusés (404)', async () => {
    const owner = await login('pol-own');
    const outsider = await login('pol-out');
    const tribeId = await createTribe(owner, { visibility: 'private' });
    const postId = await createPoll(owner, { tribeId });

    expect((await vote(outsider, postId, 0)).status).toBe(404);
    expect((await results(outsider, postId)).status).toBe(404);
  });

  it('membre : vote autorisé ; membre muet : vote 403 mais résultats lisibles', async () => {
    const owner = await login('pol-own');
    const member = await login('pol-mem');
    const muted = await login('pol-mut');
    const tribeId = await createTribe(owner, { visibility: 'private' });
    await joinAndApprove(tribeId, owner, member);
    await joinAndApprove(tribeId, owner, muted);
    const postId = await createPoll(owner, { tribeId });

    // Un membre non sanctionné peut voter et lire les résultats.
    expect((await vote(member, postId, 0)).status).toBe(200);
    expect((await results(member, postId)).status).toBe(200);

    // Muet : lecture toujours possible, écriture refusée par la sanction de tribu.
    expect([200, 201]).toContain((await sanction(tribeId, owner, muted, 'mute')).status);
    const mutedVote = await vote(muted, postId, 0);
    expect(mutedVote.status).toBe(403);
    expect(((await mutedVote.json()) as { error: { code: string } }).error.code).toBe('TRIBE_SANCTIONED');
    expect((await results(muted, postId)).status).toBe(200);
  });

  it('membre banni : accès perdu (membership supprimée → 404)', async () => {
    const owner = await login('pol-own');
    const banned = await login('pol-ban');
    const tribeId = await createTribe(owner, { visibility: 'private' });
    await joinAndApprove(tribeId, owner, banned);
    const postId = await createPoll(owner, { tribeId });

    expect([200, 201]).toContain((await sanction(tribeId, owner, banned, 'ban')).status);
    expect((await vote(banned, postId, 0)).status).toBe(404);
    expect((await results(banned, postId)).status).toBe(404);
  });
});
