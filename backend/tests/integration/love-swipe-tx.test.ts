/** #347-a — Swipe transactionnel : un rollback ne laisse ni like, ni conversation, ni notification, et rend le quota. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq, or } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { applySwipeTx, assertSwipeAllowed, runSwipeTransaction, swipe } from '../../src/modules/love/love.swipe';
import { loveQuotaKey } from '../../src/modules/love/love.quota';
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

beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('stx-a');
  bob = await onboardLoveUser('stx-b');
});
afterAll(async () => {
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

const boom = new Error('panne injectée après la transition');
const pairRows = () => db.select().from(schema.loveMatches).where(or(
  and(eq(schema.loveMatches.userId, alice.userId), eq(schema.loveMatches.candidateId, bob.userId)),
  and(eq(schema.loveMatches.userId, bob.userId), eq(schema.loveMatches.candidateId, alice.userId)),
));
const notificationsOf = (userId: string) => db.select().from(schema.notifications).where(eq(schema.notifications.userId, userId));
const conversationsOf = (userId: string) => db.select().from(schema.conversationParticipants).where(eq(schema.conversationParticipants.userId, userId));
const requestQuotaUsed = async (userId: string) => Number((await redis.get(loveQuotaKey('request', userId, new Date()))) ?? 0);

describe('#347-a : swipe transactionnel', () => {
  it('une demande annulée ne laisse ni like ni notification, et le quota request est rendu', async () => {
    const before = await requestQuotaUsed(alice.userId);
    const { score } = await assertSwipeAllowed(alice.userId, bob.userId, 'like');
    await expect(runSwipeTransaction(async (tx, ctx) => {
      const out = await applySwipeTx(tx, ctx, alice.userId, bob.userId, 'like', score);
      expect(out.outcome).toBe('request_sent');
      throw boom;
    })).rejects.toBe(boom);
    expect(await pairRows()).toHaveLength(0);
    expect(await notificationsOf(bob.userId)).toHaveLength(0);
    expect(await requestQuotaUsed(alice.userId)).toBe(before);
  });

  it('un match annulé ne laisse ni conversation ni notification orpheline', async () => {
    await swipe(bob.userId, alice.userId, 'like');
    const notifsAlice = (await notificationsOf(alice.userId)).length;
    const notifsBob = (await notificationsOf(bob.userId)).length;
    const { score } = await assertSwipeAllowed(alice.userId, bob.userId, 'like');
    await expect(runSwipeTransaction(async (tx, ctx) => {
      const out = await applySwipeTx(tx, ctx, alice.userId, bob.userId, 'like', score);
      expect(out.outcome).toBe('matched');
      throw boom;
    })).rejects.toBe(boom);
    expect(await conversationsOf(alice.userId)).toHaveLength(0);
    expect((await notificationsOf(alice.userId)).length).toBe(notifsAlice);
    expect((await notificationsOf(bob.userId)).length).toBe(notifsBob);
    const rows = await pairRows();
    expect(rows).toHaveLength(1); // seul le like de Bob, toujours en attente
    expect(rows[0]).toMatchObject({ userId: bob.userId, isMutual: false });
  });

  it('le même match, validé, crée une conversation et les deux notifications', async () => {
    const out = await swipe(alice.userId, bob.userId, 'like');
    expect(out.matched).toBe(true);
    expect(await conversationsOf(alice.userId)).toHaveLength(1);
    // Alice avait déjà reçu le « like » de Bob : même clé de déduplication (1 h), pas de seconde ligne.
    expect((await notificationsOf(alice.userId)).length).toBeGreaterThanOrEqual(1);
    expect((await notificationsOf(bob.userId)).some((n) => n.action === 'match')).toBe(true);
    await expect(swipe(alice.userId, bob.userId, 'like')).rejects.toMatchObject({ code: 'ALREADY_SWIPED' });
  });
});
