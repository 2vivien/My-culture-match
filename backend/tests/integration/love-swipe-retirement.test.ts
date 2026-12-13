/** #347-c — Retrait progressif de POST /love/swipe (flag LOVE_SWIPE_REQUIRES_SNAPSHOT). */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { env } from '../../src/config/env';
import { loveLegacySwipeCallsTotal } from '../../src/infrastructure/monitoring/metrics';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import { closeModerationQueue } from '../../src/modules/moderation/moderation.queue';
import { closeCultureEngineQueue } from '../../src/modules/culture-engine/batch.queue';

const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
const headers = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });
const post = (token: string, path: string, body: unknown) => testRequest(app, path, { method: 'POST', headers: headers(token), body: JSON.stringify(body) });

async function onboardLoveUser(prefix: string): Promise<{ token: string; userId: string }> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.46.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200) + 1}`;
  await testRequest(app, '/api/auth/send-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email }) });
  const code = (JSON.parse((await redis.get(`otp:${email}`)) ?? '{}') as { code: string }).code;
  const verify = await testRequest(app, '/api/auth/verify-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email, code }) });
  const { token } = (await verify.json()) as { token: string };
  const onboarded = await post(token, '/api/onboarding', { email, name: 'Awa', username: `awa${unique()}`, avatarSeed: 'seed', gender: 'female', seeking: 'love', birthdate: '1995-06-15', roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' }, languages: ['fr', 'fon'], intention: 'dating', acceptedTermsAt: new Date().toISOString() });
  expect(onboarded.status, await onboarded.clone().text()).toBe(201);
  await testRequest(app, '/api/consent/settings', { method: 'PATCH', headers: headers(token), body: JSON.stringify({ loveEnabled: true }) });
  const me = await testRequest(app, '/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
  return { token, userId: ((await me.json()) as { id: string }).id };
}

let alice: { token: string; userId: string };
let bob: { token: string; userId: string };
const initialMode = env.LOVE_SWIPE_REQUIRES_SNAPSHOT;

beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('ret-a');
  bob = await onboardLoveUser('ret-b');
});
afterAll(async () => {
  env.LOVE_SWIPE_REQUIRES_SNAPSHOT = initialMode;
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

const legacyCalls = async (mode: string) => {
  const { values } = await loveLegacySwipeCallsTotal.get();
  return values.filter((v) => v.labels.mode === mode).reduce((n, v) => n + v.value, 0);
};

describe('#347-c : retrait de /love/swipe', () => {
  it("mode log : l'appel est servi mais compté", async () => {
    env.LOVE_SWIPE_REQUIRES_SNAPSHOT = 'log';
    const before = await legacyCalls('log');
    const res = await post(alice.token, '/api/love/swipe', { userId: bob.userId, action: 'pass' });
    expect(res.status).toBe(200);
    expect(await legacyCalls('log')).toBe(before + 1);
  });

  it('mode enforce : 410 USE_SNAPSHOT_ACTIONS, sans rien écrire', async () => {
    env.LOVE_SWIPE_REQUIRES_SNAPSHOT = 'enforce';
    const res = await post(bob.token, '/api/love/swipe', { userId: alice.userId, action: 'like' });
    expect(res.status).toBe(410);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('USE_SNAPSHOT_ACTIONS');
    const rows = await db.select().from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, bob.userId), eq(schema.loveMatches.candidateId, alice.userId)));
    expect(rows).toHaveLength(0);
  });
});
