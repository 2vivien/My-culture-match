/** #350-b — Impressions client : rang lu dans le snapshot, rejet hors sélection, idempotence, limite de débit. */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { IMPRESSIONS_RATE_LIMIT } from '../../src/modules/love/love.impressions';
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
let alice: User; let bob: User; let carol: User;

beforeEach(async () => { await redis.del('otp:send:ip:unknown'); await redis.del(`rl:love-impressions:${alice?.userId}`); });
beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('imp-a');
  bob = await onboardLoveUser('imp-b');
  carol = await onboardLoveUser('imp-c');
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
const impressions = (user: User, snapshotId: string, events: unknown[]) => post(user.token, `/api/love/snapshots/${snapshotId}/impressions`, { events });
const eventsOf = (userId: string) => db.select().from(schema.matchingFeedbackEvents).where(eq(schema.matchingFeedbackEvents.userId, userId));

describe('#350-b : impressions client', () => {
  it('écrit rendu, vue et fiche avec le rang du snapshot, reported_by client ; un renvoi n’ajoute rien', async () => {
    const snap = await executedSnapshot(alice, [carol, bob]);
    const batch = [
      { candidateId: carol.userId, event: 'ui_rendered', rank: 1 }, { candidateId: bob.userId, event: 'ui_rendered' },
      { candidateId: bob.userId, event: 'seen', clientTs: new Date().toISOString() }, { candidateId: bob.userId, event: 'profile_open', rank: 2 },
    ];
    const first = await impressions(alice, snap, batch);
    expect(first.status, await first.clone().text()).toBe(200);
    expect(await first.json()).toEqual({ accepted: 4, duplicates: 0, rejected: [] });
    const again = await impressions(alice, snap, batch);
    expect(await again.json()).toEqual({ accepted: 0, duplicates: 4, rejected: [] });
    const rows = (await eventsOf(alice.userId)).filter((r) => r.snapshotId === snap);
    expect(rows.map((r) => `${r.event}:${r.candidateId}:${r.rank}:${r.reportedBy}:${r.algorithmVersion}`).sort()).toEqual([
      `profile_open:${bob.userId}:2:client:love-v2`, `seen:${bob.userId}:2:client:love-v2`,
      `ui_rendered:${bob.userId}:2:client:love-v2`, `ui_rendered:${carol.userId}:1:client:love-v2`,
    ]);
    expect(rows.find((r) => r.event === 'seen')?.clientTs).toBeInstanceOf(Date);
  });

  it('rejette un candidat hors sélection et un rang falsifié, sans rien écrire pour eux', async () => {
    const snap = await executedSnapshot(alice, [carol]);
    const res = await impressions(alice, snap, [
      { candidateId: bob.userId, event: 'seen' }, { candidateId: carol.userId, event: 'seen', rank: 1 }, { candidateId: carol.userId, event: 'profile_open', rank: 3 },
    ]);
    expect(await res.json()).toEqual({
      accepted: 1, duplicates: 0,
      rejected: [{ candidateId: bob.userId, event: 'seen', reason: 'not_in_snapshot' }, { candidateId: carol.userId, event: 'profile_open', reason: 'rank_mismatch' }],
    });
    const rows = (await eventsOf(alice.userId)).filter((r) => r.snapshotId === snap);
    expect(rows.map((r) => `${r.event}:${r.candidateId}`)).toEqual([`seen:${carol.userId}`]);
  });

  it('refuse le snapshot d’un autre et une sélection non exécutée (404), et un événement serveur (400)', async () => {
    const snapOfBob = await executedSnapshot(bob, [carol]);
    expect((await impressions(alice, snapOfBob, [{ candidateId: carol.userId, event: 'seen' }])).status).toBe(404);
    const [proposed] = await db.insert(schema.matchingSnapshots).values({
      userId: alice.userId, source: 'conversation', status: 'proposed', criteria: {}, criteriaHash: 'h', expiresAt: new Date(Date.now() + DAY),
    }).returning();
    expect((await impressions(alice, proposed!.id, [{ candidateId: carol.userId, event: 'seen' }])).status).toBe(404);
    const mine = await executedSnapshot(alice, [carol]);
    expect((await impressions(alice, mine, [{ candidateId: carol.userId, event: 'accept' }])).status).toBe(400);
    expect((await impressions(alice, mine, [{ candidateId: carol.userId, event: 'seen', rank: 1, userId: bob.userId }])).status).toBe(400);
  });

  it('limite le débit par utilisateur (429)', async () => {
    const snap = await executedSnapshot(alice, [carol]);
    for (let i = 0; i < IMPRESSIONS_RATE_LIMIT; i++) await impressions(alice, snap, [{ candidateId: carol.userId, event: 'seen' }]);
    const res = await impressions(alice, snap, [{ candidateId: carol.userId, event: 'seen' }]);
    expect(res.status).toBe(429);
  });
});
