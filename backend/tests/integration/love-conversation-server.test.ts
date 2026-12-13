/** #346 — Conversation Love côté serveur : historique en base, idempotence, isolement entre utilisateurs. */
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

type Turn = { phase: string; conversationId: string; criteria: Record<string, unknown>; confirmation?: { snapshotId: string } };
let alice: { token: string; userId: string };
let bob: { token: string; userId: string };

beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('lcs-a');
  bob = await onboardLoveUser('lcs-b');
});
afterAll(async () => {
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

const say = (token: string, body: Record<string, unknown>) => post(token, '/api/love/conversation', { clientMessageId: `c-${unique()}`, ...body });

describe('#346 : conversation Love persistée côté serveur', () => {
  it("relit l'historique en base : le second tour complète le premier sans que le client le renvoie", async () => {
    const first = (await (await say(alice.token, { message: 'je cherche un homme' })).json()) as Turn;
    expect(first.conversationId).toBeTruthy();
    const res = await say(alice.token, { conversationId: first.conversationId, message: 'entre 25 et 40 ans, relation sérieuse' });
    const second = (await res.json()) as Turn;
    expect(res.status, JSON.stringify(second)).toBe(200);
    expect(second.conversationId).toBe(first.conversationId);
    expect(second.criteria).toMatchObject({ genders: ['male'], ageMin: 25, ageMax: 40 });
    const rows = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, first.conversationId));
    expect(rows.filter((r) => r.role === 'user').map((r) => r.content)).toEqual(['je cherche un homme', 'entre 25 et 40 ans, relation sérieuse']);
    expect(rows.filter((r) => r.role === 'assistant')).toHaveLength(2);
    if (second.phase === 'proposal') {
      const [snap] = await db.select().from(schema.matchingSnapshots).where(eq(schema.matchingSnapshots.id, second.confirmation!.snapshotId));
      expect(snap!.conversationId).toBe(first.conversationId);
    }
  });

  it("un rejeu du même clientMessageId après réponse est refusé sans nouveau tour", async () => {
    const body = { clientMessageId: `dup-${unique()}`, message: 'une femme sérieuse' };
    const first = (await (await post(alice.token, '/api/love/conversation', body)).json()) as Turn;
    const replay = await post(alice.token, '/api/love/conversation', { ...body, conversationId: first.conversationId });
    expect(replay.status).toBe(409);
    expect(((await replay.json()) as { error: { code: string } }).error.code).toBe('AGENT_MESSAGE_REPLAYED');
    const rows = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, first.conversationId));
    expect(rows).toHaveLength(2);
  });

  it("un premier message rejoué sans conversationId retrouve sa conversation (409 + conversationId, pas de doublon)", async () => {
    const body = { clientMessageId: `first-${unique()}`, message: 'une femme de 30 ans' };
    const first = (await (await post(alice.token, '/api/love/conversation', body)).json()) as Turn;
    const before = await db.select().from(schema.agentConversations).where(eq(schema.agentConversations.userId, alice.userId));
    const replay = await post(alice.token, '/api/love/conversation', body);
    expect(replay.status).toBe(409);
    const err = (await replay.json()) as { error: { code: string; details: { conversationId: string } } };
    expect(err.error).toMatchObject({ code: 'AGENT_MESSAGE_REPLAYED', details: { conversationId: first.conversationId } });
    const after = await db.select().from(schema.agentConversations).where(eq(schema.agentConversations.userId, alice.userId));
    expect(after).toHaveLength(before.length);
    // Le même identifiant reste libre sur une autre surface ou pour un autre utilisateur.
    const other = await post(bob.token, '/api/love/conversation', body);
    expect(other.status).toBe(200);
  });

  it("la conversation d'un autre utilisateur est introuvable (404), en écriture comme en lecture", async () => {
    const first = (await (await say(alice.token, { message: 'un homme' })).json()) as Turn;
    const write = await say(bob.token, { conversationId: first.conversationId, message: 'coucou' });
    expect(write.status).toBe(404);
    const read = await testRequest(app, `/api/agent/conversations/${first.conversationId}/messages`, { headers: headers(bob.token) });
    expect(read.status).toBe(404);
    const del = await testRequest(app, `/api/agent/conversations/${first.conversationId}`, { method: 'DELETE', headers: headers(bob.token) });
    expect(del.status).toBe(404);
  });

  it('liste, relit puis supprime ses conversations', async () => {
    const first = (await (await say(bob.token, { message: 'une femme' })).json()) as Turn;
    const list = (await (await testRequest(app, '/api/agent/conversations?surface=love', { headers: headers(bob.token) })).json()) as { conversations: Array<{ id: string }> };
    expect(list.conversations.map((c) => c.id)).toContain(first.conversationId);
    const msgs = (await (await testRequest(app, `/api/agent/conversations/${first.conversationId}/messages`, { headers: headers(bob.token) })).json()) as { messages: Array<{ role: string }> };
    expect(msgs.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    const del = await testRequest(app, `/api/agent/conversations/${first.conversationId}`, { method: 'DELETE', headers: headers(bob.token) });
    expect(del.status).toBe(200);
    const rows = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, first.conversationId));
    expect(rows).toHaveLength(0);
  });

  it('#348-b : écrit les signaux du tour, sans les exposer, et un nouveau tour remplace les précédents', async () => {
    const first = await say(alice.token, { message: 'une femme entre 25 et 35 ans' });
    const turn = (await first.json()) as Turn & Record<string, unknown>;
    expect(turn).not.toHaveProperty('extraction');
    const signals = async () => db.select().from(schema.agentSignals).where(eq(schema.agentSignals.conversationId, turn.conversationId));
    const rows = await signals();
    expect(rows.map((r) => r.feature).sort()).toEqual(['ageMax', 'ageMin', 'genders']);
    expect(rows.every((r) => r.provenance === 'explicit' && Number(r.confidence) === 0.5 && r.status === 'unconfirmed')).toBe(true);
    expect(rows[0]!.extractor).toMatchObject({ provider: 'deterministic', promptVersion: 'love-intent.v2' });
    // Tour dicté : l'extraction relit toute la conversation ; un seul signal vivant par champ.
    await say(alice.token, { conversationId: turn.conversationId, message: 'pour une relation sérieuse', channel: 'audio_transcript' });
    const after = await signals();
    const live = after.filter((r) => r.status === 'unconfirmed');
    expect(live.filter((r) => r.feature === 'ageMin')).toHaveLength(1);
    expect(live.find((r) => r.feature === 'ageMin')!.value).toBe(25);
    expect(live.find((r) => r.feature === 'relationshipGoal')).toMatchObject({ value: 'serious', provenance: 'transcript' });
    expect(after.filter((r) => r.status === 'superseded').length).toBeGreaterThanOrEqual(3);
  });

  it("#348 : changer de provider en cours de conversation garde l'historique et les sélections", async () => {
    const first = (await (await say(bob.token, { message: 'un homme entre 25 et 40 ans pour une relation sérieuse' })).json()) as Turn;
    const before = process.env.AI_PROVIDER;
    process.env.AI_PROVIDER = 'fake';
    try {
      const res = await say(bob.token, { conversationId: first.conversationId, message: 'toujours pareil' });
      expect(res.status).toBe(200);
      const rows = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, first.conversationId));
      expect(rows.filter((r) => r.role === 'user')).toHaveLength(2);
      const signals = await db.select().from(schema.agentSignals).where(eq(schema.agentSignals.conversationId, first.conversationId));
      expect(signals.some((r) => (r.extractor as { provider: string }).provider === 'deterministic')).toBe(true);
      if (first.confirmation) {
        const [snap] = await db.select().from(schema.matchingSnapshots).where(eq(schema.matchingSnapshots.id, first.confirmation.snapshotId));
        expect(snap).toBeTruthy();
      }
    } finally {
      if (before === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = before;
    }
  });
});

