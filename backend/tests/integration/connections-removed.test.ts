import { describe, it, expect, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function login(): Promise<string> {
  const email = `gone-connections-${unique()}@example.com`;
  const ip = `10.61.${Math.floor(Math.random() * 200)}.1`;
  await testRequest(app, '/api/auth/send-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email }),
  });
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error('OTP introuvable pour le test');
  const code = (JSON.parse(raw) as { code: string }).code;
  const res = await testRequest(app, '/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email, code }),
  });
  return ((await res.json()) as { token: string }).token;
}

afterAll(async () => {
  await closeFeedFanoutQueue();
  await closeSearchQueue();
  await closeEmbeddingQueue();
  await closeCountersFlushQueue();
  await redis.quit();
});

const auth = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });

describe('Anciennes routes Connections/Friendship supprimées (#322)', () => {
  it('GET /api/connections/companions répond 404', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/connections/companions', { headers: auth(token) });
    expect(res.status).toBe(404);
  });

  it('GET /api/connections/interested répond 404', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/connections/interested', { headers: auth(token) });
    expect(res.status).toBe(404);
  });

  it('GET /api/requests répond 404', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/requests', { headers: auth(token) });
    expect(res.status).toBe(404);
  });

  it('POST /api/requests/:id/accept répond 404', async () => {
    const token = await login();
    const res = await testRequest(app, '/api/requests/some-id/accept', { method: 'POST', headers: auth(token) });
    expect(res.status).toBe(404);
  });
});
