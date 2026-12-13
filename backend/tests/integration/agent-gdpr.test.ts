/** #346 — RGPD de la mémoire agent et des snapshots : export, effacement du compte, rétention. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { exportUserData, deleteAccount } from '../../src/modules/users/account.service';
import { purgeAgentMemory } from '../../src/modules/agent/agent.retention';
import { purgeMatchingSnapshots } from '../../src/modules/love/love.snapshots.retention';
import { closeAccountCleanupQueue } from '../../src/modules/users/account-cleanup.queue';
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

type Turn = { phase: string; conversationId: string; confirmation?: { snapshotId: string } };
let alice: { token: string; userId: string };
let bob: { token: string; userId: string };

beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('gdpr-a');
  bob = await onboardLoveUser('gdpr-b');
});
afterAll(async () => {
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue(), closeAccountCleanupQueue()]);
});

const DAY = 86_400_000;
const extractor = { provider: 'fake', model: 'm', promptVersion: 'v1' };

/** Conversation + proposition + clic + signal + feedback : toute la mémoire d'un utilisateur. */
async function fillMemory(user: { token: string; userId: string }) {
  const res = await post(user.token, '/api/love/conversation', { clientMessageId: `c-${unique()}`, message: 'un homme entre 25 et 40 ans pour une relation sérieuse' });
  const turn = (await res.json()) as Turn;
  expect(turn.phase).toBe('proposal');
  const snapshotId = turn.confirmation!.snapshotId;
  expect((await post(user.token, '/api/love/searches', { snapshotId })).status).toBe(200);
  const [message] = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, turn.conversationId)).limit(1);
  await db.insert(schema.agentSignals).values({
    userId: user.userId, conversationId: turn.conversationId, sourceMessageId: message!.id, feature: 'ageMin', value: 25,
    provenance: 'explicit', confidence: '1.000', schemaVersion: 1, extractor,
  });
  await db.insert(schema.matchingFeedbackEvents).values({
    userId: user.userId, snapshotId, event: 'seen', source: 'ui', reportedBy: 'client', idempotencyKey: `k-${unique()}`,
  });
  return { conversationId: turn.conversationId, snapshotId };
}

async function countFor(userId: string) {
  const [c, m, s, snaps, f] = await Promise.all([
    db.select().from(schema.agentConversations).where(eq(schema.agentConversations.userId, userId)),
    db.select().from(schema.agentMessages).where(eq(schema.agentMessages.userId, userId)),
    db.select().from(schema.agentSignals).where(eq(schema.agentSignals.userId, userId)),
    db.select().from(schema.matchingSnapshots).where(eq(schema.matchingSnapshots.userId, userId)),
    db.select().from(schema.matchingFeedbackEvents).where(eq(schema.matchingFeedbackEvents.userId, userId)),
  ]);
  return { conversations: c.length, messages: m.length, signals: s.length, snapshots: snaps.length, feedback: f.length };
}

describe('#346 : RGPD de la mémoire agent et des snapshots', () => {
  it("l'export contient conversations, messages, signaux, snapshots avec éléments et feedback", async () => {
    const { conversationId, snapshotId } = await fillMemory(alice);
    const out = (await exportUserData(alice.userId)) as Record<string, Array<Record<string, unknown>>>;
    expect(out.agentConversations!.map((c) => c.id)).toContain(conversationId);
    expect(out.agentMessages!.length).toBeGreaterThanOrEqual(2);
    expect(out.agentSignals!.some((s) => s.feature === 'ageMin' && s.provenance === 'explicit')).toBe(true);
    const snap = out.matchingSnapshots!.find((s) => s.id === snapshotId)!;
    expect(snap).toMatchObject({ status: 'executed' });
    expect(Array.isArray(snap.items)).toBe(true);
    expect(out.matchingFeedback!.some((f) => f.snapshotId === snapshotId)).toBe(true);
    // Rien d'un autre utilisateur.
    expect(out.agentMessages!.every((m) => m.userId === alice.userId)).toBe(true);
  });

  it('la rétention purge ce qui a expiré et garde le reste', async () => {
    const now = new Date();
    const old = new Date(now.getTime() - 400 * DAY);
    const conv = (await db.insert(schema.agentConversations).values({ userId: bob.userId, surface: 'love', updatedAt: old, createdAt: old }).returning())[0]!;
    const [oldMsg] = await db.insert(schema.agentMessages).values({ conversationId: conv.id, userId: bob.userId, role: 'user', content: 'ancien', createdAt: old }).returning();
    await db.insert(schema.agentSignals).values({ userId: bob.userId, conversationId: conv.id, sourceMessageId: oldMsg!.id, feature: 'f', value: 1, provenance: 'inference', confidence: '0.5', schemaVersion: 1, extractor, createdAt: old });
    const fresh = await fillMemory(bob);
    const base = { userId: bob.userId, source: 'conversation' as const, criteria: {}, criteriaHash: 'h' };
    const executedOld = { ...base, status: 'executed' as const, algorithmVersion: 'love-v2', resultCount: 0, executedAt: old, createdAt: old, expiresAt: old };
    const [stale] = await db.insert(schema.matchingSnapshots).values(executedOld).returning();
    const [kept] = await db.insert(schema.matchingSnapshots).values(executedOld).returning();
    await db.insert(schema.matchingFeedbackEvents).values({ userId: bob.userId, snapshotId: kept!.id, event: 'pass', source: 'ui', reportedBy: 'server', idempotencyKey: `k-${unique()}`, recordedAt: new Date(now.getTime() - 200 * DAY) });
    // Un simple rendu client ne prolonge pas la sélection au-delà de 180 jours.
    const [renderedOnly] = await db.insert(schema.matchingSnapshots).values(executedOld).returning();
    await db.insert(schema.matchingFeedbackEvents).values({ userId: bob.userId, snapshotId: renderedOnly!.id, event: 'ui_rendered', source: 'ui', reportedBy: 'client', idempotencyKey: `k-${unique()}`, recordedAt: new Date(now.getTime() - 200 * DAY) });
    const [expiredProposal] = await db.insert(schema.matchingSnapshots).values({ ...base, status: 'proposed', expiresAt: new Date(now.getTime() - 60_000) }).returning();

    const agent = await purgeAgentMemory(now);
    const snaps = await purgeMatchingSnapshots(now);
    expect(agent.messages).toBeGreaterThanOrEqual(1);
    expect(snaps.snapshots).toBeGreaterThanOrEqual(1);

    const ids = async (table: typeof schema.matchingSnapshots) => (await db.select({ id: table.id }).from(table).where(eq(table.userId, bob.userId))).map((r) => r.id);
    const remaining = await ids(schema.matchingSnapshots);
    expect(remaining).not.toContain(stale!.id);
    expect(remaining).not.toContain(renderedOnly!.id);
    expect(remaining).not.toContain(expiredProposal!.id);
    expect(remaining).toContain(kept!.id); // un feedback encore conservé garde son snapshot
    expect(remaining).toContain(fresh.snapshotId);
    expect(await db.select().from(schema.agentConversations).where(eq(schema.agentConversations.id, conv.id))).toHaveLength(0);
    const freshMsgs = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, fresh.conversationId));
    expect(freshMsgs.length).toBeGreaterThanOrEqual(2);
  });

  it("l'effacement du compte supprime toute la mémoire agent et les snapshots", async () => {
    await fillMemory(bob);
    expect((await countFor(bob.userId)).messages).toBeGreaterThan(0);
    await deleteAccount(bob.userId);
    expect(await countFor(bob.userId)).toEqual({ conversations: 0, messages: 0, signals: 0, snapshots: 0, feedback: 0 });
  });
});
