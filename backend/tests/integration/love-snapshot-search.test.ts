/** #345/#346 — Parcours complet : tour de conversation → snapshot proposé → clic → snapshot exécuté. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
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

type Turn = { phase: string; conversationId?: string; confirmation?: { snapshotId: string; criteriaHash: string } };
let alice: { token: string; userId: string };
let bob: { token: string; userId: string };

beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('lss-a');
  bob = await onboardLoveUser('lss-b');
});
afterAll(async () => {
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

async function propose(token: string): Promise<string> {
  const res = await post(token, '/api/love/conversation', { clientMessageId: `c-${unique()}`, message: 'un homme entre 25 et 40 ans pour une relation sérieuse' });
  const turn = (await res.json()) as Turn;
  expect(res.status, JSON.stringify(turn)).toBe(200);
  expect(turn.phase).toBe('proposal');
  expect(turn).not.toHaveProperty('results');
  return turn.confirmation!.snapshotId;
}

describe('#345/#346 : recherche Love explicite adossée aux snapshots', () => {
  it('le tour de conversation crée un snapshot proposed sans lancer le moteur', async () => {
    const snapshotId = await propose(alice.token);
    const [row] = await db.select().from(schema.matchingSnapshots).where(eq(schema.matchingSnapshots.id, snapshotId));
    expect(row).toMatchObject({ userId: alice.userId, status: 'proposed', resultCount: null });
    expect(row!.conversationId).toBeTruthy();
  });

  it('le clic exécute le moteur et la relecture du snapshot est identique à la réponse', async () => {
    const snapshotId = await propose(alice.token);
    const res = await post(alice.token, '/api/love/searches', { snapshotId });
    expect(res.status).toBe(200);
    const out = (await res.json()) as { kind: string; snapshotId: string; results: Array<{ id: string; reasons: string[] }> };
    expect(out.snapshotId).toBe(snapshotId);
    expect(out.kind).toBe(out.results.length ? 'results' : 'empty');
    const read = await testRequest(app, `/api/love/snapshots/${snapshotId}`, { headers: headers(alice.token) });
    const snap = (await read.json()) as { status: string; resultCount: number; algorithmVersion: string; items: Array<{ rank: number; candidateId: string; reasons: string[] }> };
    expect(snap).toMatchObject({ status: 'executed', resultCount: out.results.length, algorithmVersion: 'love-v2' });
    expect(snap.items.map((i) => i.candidateId)).toEqual(out.results.map((r) => r.id));
    expect(snap.items.map((i) => i.reasons)).toEqual(out.results.map((r) => r.reasons));
  });

  it('double clic : la seconde requête est refusée sans relancer le moteur', async () => {
    const snapshotId = await propose(alice.token);
    const [a, b] = await Promise.all([post(alice.token, '/api/love/searches', { snapshotId }), post(alice.token, '/api/love/searches', { snapshotId })]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
  });

  it('un autre utilisateur ne peut ni lancer ni relire le snapshot (404)', async () => {
    const snapshotId = await propose(alice.token);
    expect((await post(bob.token, '/api/love/searches', { snapshotId })).status).toBe(404);
    expect((await testRequest(app, `/api/love/snapshots/${snapshotId}`, { headers: headers(bob.token) })).status).toBe(404);
    const [row] = await db.select().from(schema.matchingSnapshots).where(eq(schema.matchingSnapshots.id, snapshotId));
    expect(row?.status).toBe('proposed');
  });

  it('le client ne peut pas fournir de critères ni de candidats à la recherche', async () => {
    const snapshotId = await propose(alice.token);
    const res = await post(alice.token, '/api/love/searches', { snapshotId, criteria: { ageMin: 18 }, candidateIds: ['x'] });
    expect(res.status).toBe(400);
  });
});
