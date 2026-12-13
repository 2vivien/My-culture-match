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

async function login(prefix = 'cv2'): Promise<string> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.60.${Math.floor(Math.random() * 200)}.1`;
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

async function createTribe(token: string): Promise<string> {
  const res = await testRequest(app, '/api/tribes', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      name: `tribe-${unique()}`,
      tag: `tribe-${unique()}`.slice(0, 20).replace(/[^a-z0-9-]/g, '-'),
      description: 'test',
      topic: 'art',
      rules: [{ title: 'Règle 1', description: 'desc 1' }, { title: 'Règle 2', description: 'desc 2' }],
    }),
  });
  const body = (await res.json()) as { id: string };
  return body.id;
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

describe('Community V2 — création de publications structurées', () => {
  it('crée un sondage valide (201)', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        type: 'poll',
        title: 'Sondage culture',
        pollQuestion: 'Quelle culture te fascine le plus ?',
        pollOptions: ['Japon', 'Brésil', 'Sénégal'],
      }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { type: string };
    expect(body.type).toBe('poll');
  });

  it('refuse un sondage avec moins de 2 options (400)', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        type: 'poll',
        pollQuestion: 'Q ?',
        pollOptions: ['A'],
      }),
    });
    expect(res.status).toBe(400);
  });

  it('crée une question (201)', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'question', title: 'Question', body: 'Pourquoi ?' }),
    });
    expect(res.status).toBe(201);
  });

  it('crée une annonce (201)', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'announcement', title: 'Annonce importante' }),
    });
    expect(res.status).toBe(201);
  });

  it('crée une ressource avec URL (201)', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'resource', title: 'Ressource', linkUrl: 'https://example.com' }),
    });
    expect(res.status).toBe(201);
  });

  it('refuse de poster dans une tribu sans être membre (403)', async () => {
    const owner = await login('owner');
    const tribeId = await createTribe(owner);
    const outsider = await login('outsider');
    const res = await testRequest(app, '/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${outsider}` },
      body: JSON.stringify({ type: 'poll', title: 'Poll test', pollQuestion: 'Q ?', pollOptions: ['A', 'B'], tribeId }),
    });
    expect(res.status).toBe(403);
  });
});

describe('Community V2 — non-régression types historiques', () => {
  it('crée toujours un post Text (201)', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'Text', title: 'Titre', body: 'corps' }),
    });
    expect(res.status).toBe(201);
  });
});