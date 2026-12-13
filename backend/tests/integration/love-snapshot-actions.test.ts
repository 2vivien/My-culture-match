/** #347-b — Actions Love par snapshot : appartenance, expiration, revalidation, idempotence durable. */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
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
  alice = await onboardLoveUser('act-a');
  bob = await onboardLoveUser('act-b');
  carol = await onboardLoveUser('act-c');
  dan = await onboardLoveUser('act-d');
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
const actionsOf = (userId: string) => db.select().from(schema.loveActions).where(eq(schema.loveActions.userId, userId));
const likes = (from: User, to: User) => db.select().from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, from.userId), eq(schema.loveMatches.candidateId, to.userId)));
const notifs = (to: User, from: User) => db.select().from(schema.notifications).where(and(eq(schema.notifications.userId, to.userId), eq(schema.notifications.actorId, from.userId)));

describe('#347-b : actions par snapshot', () => {
  it('refuse une cible absente, un snapshot étranger, inconnu ou expiré, sans rien écrire', async () => {
    const mine = await executedSnapshot(alice, [bob]);
    const foreign = await executedSnapshot(carol, [bob]);
    const expired = await executedSnapshot(alice, [bob], new Date(Date.now() - 8 * DAY));
    const absent = await act(alice, mine, { candidateId: carol.userId, action: 'accept' });
    expect(absent.status).toBe(404);
    expect(((await absent.json()) as { error: { code: string } }).error.code).toBe('CANDIDATE_NOT_IN_SNAPSHOT');
    const unknown = await act(alice, 'snap-inconnu', { candidateId: bob.userId, action: 'accept' });
    const stranger = await act(alice, foreign, { candidateId: bob.userId, action: 'accept' });
    expect(unknown.status).toBe(404);
    expect(stranger.status).toBe(404);
    expect(await stranger.json()).toEqual(await unknown.json());
    expect((await act(alice, expired, { candidateId: bob.userId, action: 'accept' })).status).toBe(410);
    expect(await actionsOf(alice.userId)).toHaveLength(0);
    expect(await likes(alice, bob)).toHaveLength(0);
  });

  it('10 requêtes parallèles avec la même clé : une seule demande, 10 réponses identiques', async () => {
    const snapshotId = await executedSnapshot(alice, [bob]);
    const body = { candidateId: bob.userId, action: 'accept', idempotencyKey: `same-${unique()}` };
    const responses = await Promise.all(Array.from({ length: 10 }, () => post(alice.token, `/api/love/snapshots/${snapshotId}/actions`, body)));
    expect(responses.map((r) => r.status)).toEqual(Array(10).fill(200));
    const outs = (await Promise.all(responses.map((r) => r.json()))) as Array<Record<string, unknown>>;
    const strip = ({ replayed: _r, ...rest }: Record<string, unknown>) => Object.fromEntries(Object.entries(rest).sort(([a], [b]) => a.localeCompare(b)));
    expect(new Set(outs.map((o) => JSON.stringify(strip(o)))).size).toBe(1);
    expect(outs.filter((o) => o.replayed === false)).toHaveLength(1);
    expect(outs[0]).toMatchObject({ state: 'request_sent', matched: false });
    expect(await likes(alice, bob)).toHaveLength(1);
    expect((await likes(alice, bob))[0]!.matchScore).toBe(87); // score V2 affiché, pas compatLove
    expect(await notifs(bob, alice)).toHaveLength(1);
    // Une seconde clé pour la même décision ne crée pas de seconde demande.
    const other = await act(alice, snapshotId, { candidateId: bob.userId, action: 'accept' });
    expect(other.status).toBe(200);
    expect(await other.json()).toMatchObject({ state: 'already_decided' });
    expect(await likes(alice, bob)).toHaveLength(1);
    // Aucun second événement accept pour une décision déjà prise.
    const accepts = await db.select().from(schema.matchingFeedbackEvents).where(and(
      eq(schema.matchingFeedbackEvents.snapshotId, snapshotId), eq(schema.matchingFeedbackEvents.event, 'accept')));
    expect(accepts).toHaveLength(1);
    // Rejeu tardif de la clé d'origine : réponse enregistrée, à l'identique.
    const replay = await post(alice.token, `/api/love/snapshots/${snapshotId}/actions`, body);
    expect(strip((await replay.json()) as Record<string, unknown>)).toEqual(strip(outs[0]!));
    // La même clé pour une autre action est refusée.
    const misuse = await post(alice.token, `/api/love/snapshots/${snapshotId}/actions`, { ...body, action: 'pass' });
    expect(misuse.status).toBe(409);
  });

  it('pass et defer : ni notification ni like ; defer puis accept est permis', async () => {
    const snapshotId = await executedSnapshot(carol, [dan, alice]);
    const deferred = await act(carol, snapshotId, { candidateId: dan.userId, action: 'defer' });
    expect(await deferred.json()).toMatchObject({ state: 'deferred' });
    expect(await likes(carol, dan)).toHaveLength(0);
    const passed = await act(carol, snapshotId, { candidateId: alice.userId, action: 'pass' });
    expect(await passed.json()).toMatchObject({ state: 'passed' });
    expect((await likes(carol, alice))[0]).toMatchObject({ action: 'pass' });
    expect(await notifs(dan, carol)).toHaveLength(0);
    expect(await notifs(alice, carol)).toHaveLength(0);
    const accepted = await act(carol, snapshotId, { candidateId: dan.userId, action: 'accept' });
    expect(await accepted.json()).toMatchObject({ state: 'request_sent' });
    const feedback = await db.select().from(schema.matchingFeedbackEvents).where(eq(schema.matchingFeedbackEvents.snapshotId, snapshotId));
    expect(feedback.map((f) => f.event).sort()).toEqual(['accept', 'defer', 'pass', 'request_sent']); // #350-a : l'accept crée une demande, rattachée au même snapshot
  });

  it('un blocage ou un consentement retiré après le snapshot est revérifié au moment de l\'action', async () => {
    const snapshotId = await executedSnapshot(dan, [bob, alice]);
    await db.insert(schema.blocks).values({ blockerId: bob.userId, blockedId: dan.userId });
    const blocked = await act(dan, snapshotId, { candidateId: bob.userId, action: 'accept' });
    expect(blocked.status).toBe(403);
    await testRequest(app, '/api/consent/settings', { method: 'PATCH', headers: headers(alice.token), body: JSON.stringify({ loveEnabled: false }) });
    const noConsent = await act(dan, snapshotId, { candidateId: alice.userId, action: 'accept' });
    expect(noConsent.status).toBe(403);
    expect(await actionsOf(dan.userId)).toHaveLength(0);
    expect(await likes(dan, bob)).toHaveLength(0);
  });

  it('accepter quelqu\'un qui a déjà accepté crée le match et la conversation', async () => {
    const eve = await onboardLoveUser('act-e');
    const finn = await onboardLoveUser('act-f');
    const a = await executedSnapshot(eve, [finn]);
    const d = await executedSnapshot(finn, [eve]);
    expect(await (await act(eve, a, { candidateId: finn.userId, action: 'accept' })).json()).toMatchObject({ state: 'request_sent' });
    const out = (await (await act(finn, d, { candidateId: eve.userId, action: 'accept' })).json()) as { state: string; conversationId?: string };
    expect(out, JSON.stringify(out)).toMatchObject({ state: 'matched' });
    expect(out.conversationId).toBeTruthy();
  });
});
