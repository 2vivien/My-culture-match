import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function getOtpCode(email: string): Promise<string> {
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error('OTP introuvable');
  return (JSON.parse(raw) as { code: string }).code;
}

const eventsFor = (userId: string, event: string) => db
  .select({ id: schema.productEvents.id, properties: schema.productEvents.properties })
  .from(schema.productEvents)
  .where(and(eq(schema.productEvents.userId, userId), eq(schema.productEvents.event, event)));

beforeAll(async () => { await redis.flushall(); });
afterAll(async () => {
  await redis.flushall();
  await Promise.all([closeFeedFanoutQueue(), closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue()]);
  await redis.quit();
});

describe('analytics — hooks de cycle de vie', () => {
  it('émet signup_completed à la création du compte et onboarding_completed à la fin de l onboarding', async () => {
    const email = `analytics-${unique()}@example.com`;
    const ip = `10.90.${Math.floor(Math.random() * 200)}.1`;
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
    expect(verify.status).toBe(200);
    const { token, user, isNewUser } = await verify.json() as {
      token: string; user: { id: string }; isNewUser: boolean;
    };
    expect(isNewUser).toBe(true);
    expect(await eventsFor(user.id, 'signup_completed')).toHaveLength(1);

    const onboarding = await testRequest(app, '/api/onboarding', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        email, name: 'Awa', username: `awa${unique()}`, avatarSeed: 'seed',
        gender: 'female', seeking: 'friendship', birthdate: '1995-06-15',
        roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
        languages: ['fr'], intention: 'dating', acceptedTermsAt: new Date().toISOString(),
      }),
    });
    expect(onboarding.status).toBe(201);
    const rows = await eventsFor(user.id, 'onboarding_completed');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.properties).toEqual({});
  });
});
