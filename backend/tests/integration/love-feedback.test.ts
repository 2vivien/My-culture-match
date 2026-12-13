/** #350-a — Événements serveur rattachés au snapshot : rang d'origine, idempotence, rattachement par paire. */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { recordExpiredLoveRequests } from '../../src/modules/love/love.feedback';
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

type User = { token: string; userId: string };
let alice: User; let bob: User; let carol: User; let dan: User;

beforeEach(async () => { await redis.del('otp:send:ip:unknown'); });
beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('fb-a');
  bob = await onboardLoveUser('fb-b');
  carol = await onboardLoveUser('fb-c');
  dan = await onboardLoveUser('fb-d');
});
afterAll(async () => {
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

const DAY = 86_400_000;
/** Sélection exécutée de `owner` montrant `candidates`, rangs 1..n. */
async function executedSnapshot(owner: User, candidates: User[], executedAt = new Date()): Promise<string> {
  const [snap] = await db.insert(schema.matchingSnapshots).values({
    userId: owner.userId, source: 'conversation', status: 'executed', criteria: {}, criteriaHash: 'h', algorithmVersion: 'love-v2',
    policyVersion: 'love-v2-1', resultCount: candidates.length, executedAt, expiresAt: new Date(executedAt.getTime() + 7 * DAY),
  }).returning();
  if (candidates.length) {
    await db.insert(schema.matchingSnapshotItems).values(candidates.map((c, i) => ({ snapshotId: snap!.id, rank: i + 1, candidateId: c.userId, scoreDisplay: 87 - i, reasons: ['valeurs communes'] })));
  }
  return snap!.id;
}
const act = (user: User, snapshotId: string, body: Record<string, unknown>) =>
  post(user.token, `/api/love/snapshots/${snapshotId}/actions`, { idempotencyKey: `key-${unique()}`, ...body });
const eventsOf = (userId: string) => db.select().from(schema.matchingFeedbackEvents).where(eq(schema.matchingFeedbackEvents.userId, userId));
const summary = (rows: Array<{ event: string; rank: number | null; snapshotId: string; candidateId: string | null }>) =>
  rows.map((r) => `${r.event}:${r.snapshotId}:${r.candidateId}:${r.rank}`).sort();

describe('#350-a : événements serveur', () => {
  it('une demande envoyée est rattachée au snapshot avec le rang d’origine ; un rejeu n’ajoute rien', async () => {
    const snap = await executedSnapshot(alice, [carol, bob]);
    const key = `key-${unique()}`;
    expect((await act(alice, snap, { candidateId: bob.userId, action: 'accept', idempotencyKey: key })).status).toBe(200);
    expect((await act(alice, snap, { candidateId: bob.userId, action: 'accept', idempotencyKey: key })).status).toBe(200);
    expect(summary(await eventsOf(alice.userId))).toEqual([`accept:${snap}:${bob.userId}:2`, `request_sent:${snap}:${bob.userId}:2`]);
  });

  it('le match accepté depuis les demandes est rattaché au dernier snapshot de chacun', async () => {
    const older = await executedSnapshot(bob, [alice], new Date(Date.now() - 3 * DAY));
    const latest = await executedSnapshot(bob, [dan, alice]);
    const res = await post(bob.token, `/api/love/requests/${alice.userId}/accept`, {});
    expect(res.status, await res.clone().text()).toBe(200);
    const bobEvents = summary((await eventsOf(bob.userId)).filter((e) => e.event === 'matched'));
    expect(bobEvents).toEqual([`matched:${latest}:${alice.userId}:2`]);
    expect(bobEvents.join()).not.toContain(older);
    const aliceMatched = (await eventsOf(alice.userId)).filter((e) => e.event === 'matched');
    expect(aliceMatched).toHaveLength(1);
    expect(aliceMatched[0]).toMatchObject({ candidateId: bob.userId, rank: 2, reportedBy: 'server' });
  });

  it('blocage et signalement : rattachés s’il existe un snapshot récent, sinon rien n’est écrit', async () => {
    const snap = await executedSnapshot(carol, [dan]);
    expect((await post(carol.token, `/api/safety/users/${dan.userId}/block`, {})).status).toBe(201);
    const report = await post(carol.token, '/api/reports', { targetType: 'user', targetId: dan.userId, reason: 'spam' });
    expect(report.status, await report.clone().text()).toBe(201);
    expect(summary(await eventsOf(carol.userId))).toEqual([`block:${snap}:${dan.userId}:1`, `report:${snap}:${dan.userId}:1`]);
    // Aucun snapshot de dan ne montre carol : son blocage n'écrit aucun événement.
    expect((await post(dan.token, `/api/safety/users/${carol.userId}/block`, {})).status).toBe(201);
    expect(await eventsOf(dan.userId)).toHaveLength(0);
  });

  it('demande expirée : un événement expired, une seule fois', async () => {
    const snap = await executedSnapshot(dan, [bob], new Date(Date.now() - 20 * DAY));
    await db.insert(schema.loveMatches).values({ userId: dan.userId, candidateId: bob.userId, action: 'like', isMutual: false, matchScore: 70, createdAt: new Date(Date.now() - 2 * DAY) });
    const now = new Date();
    expect(await recordExpiredLoveRequests(now, 1)).toBe(1);
    expect(await recordExpiredLoveRequests(now, 1)).toBe(0);
    expect(summary((await eventsOf(dan.userId)).filter((e) => e.event === 'expired'))).toEqual([`expired:${snap}:${bob.userId}:1`]);
  });

  it('une recherche n’écrit plus de fausses « impressions » dans love_events', async () => {
    const before = await db.select().from(schema.loveEvents).where(eq(schema.loveEvents.userId, alice.userId));
    await post(alice.token, '/api/love/search', { query: 'une personne qui aime voyager' });
    const after = await db.select().from(schema.loveEvents).where(eq(schema.loveEvents.userId, alice.userId));
    expect(after).toHaveLength(before.length);
  });
});
