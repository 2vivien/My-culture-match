/** #349-d — Assistant privé de messagerie : jamais visible des autres, jamais hors de ses conversations. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { env } from '../../src/config/env';
import { createConversationForUsers, sendMessage } from '../../src/modules/messages/messages.service';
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

type Account = { token: string; userId: string };
let alice: Account;
let bob: Account;
let carol: Account;
let direct: string;
let group: string;
const initial = env.AGENT_MESSAGING_ENABLED;

beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('msg-a');
  bob = await onboardLoveUser('msg-b');
  carol = await onboardLoveUser('msg-c');
  direct = (await createConversationForUsers(alice.userId, bob.userId)).id;
  await sendMessage(direct, bob.userId, { type: 'text', text: 'On se voit samedi au marché ?' } as never);
  const [g] = await db.insert(schema.conversations).values({ isGroup: true }).returning();
  group = g!.id;
  await db.insert(schema.conversationParticipants).values([alice, bob, carol].map((u) => ({ conversationId: group, userId: u.userId })));
});
afterAll(async () => {
  env.AGENT_MESSAGING_ENABLED = initial;
  delete process.env.AI_PROVIDER;
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

const turn = (a: Account, body: Record<string, unknown>) => post(a.token, '/api/agent/messaging/turns', { clientMessageId: `m-${unique()}`, message: 'Peux-tu reformuler : ok pour samedi', action: 'rephrase', ...body });
const code = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code;
const countMessages = async (conversationId: string) => (await db.select().from(schema.messages).where(eq(schema.messages.conversationId, conversationId))).length;

describe('#349-d : assistant de messagerie', () => {
  it('désactivé par défaut : 404 AGENT_MESSAGING_DISABLED', async () => {
    env.AGENT_MESSAGING_ENABLED = false;
    const res = await turn(alice, { linkedConversationId: direct });
    expect([res.status, await code(res)]).toEqual([404, 'AGENT_MESSAGING_DISABLED']);
  });

  it('activé : répond en privé, rien n’est ajouté à la conversation', async () => {
    env.AGENT_MESSAGING_ENABLED = true;
    process.env.AI_PROVIDER = 'fake';
    const before = await countMessages(direct);
    const res = await turn(alice, { linkedConversationId: direct, action: 'summarize', message: 'Résume' });
    expect(res.status, await res.clone().text()).toBe(200);
    const out = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(out).sort()).toEqual(['action', 'conversationId', 'ok', 'reply']);
    expect(await countMessages(direct)).toBe(before);
    const [conv] = await db.select().from(schema.agentConversations).where(eq(schema.agentConversations.id, out.conversationId as string));
    expect(conv).toMatchObject({ surface: 'messaging', linkedConversationId: direct, userId: alice.userId });
  });

  it('non-participant : 404, comme une conversation inexistante', async () => {
    env.AGENT_MESSAGING_ENABLED = true;
    const res = await turn(carol, { linkedConversationId: direct });
    expect([res.status, await code(res)]).toEqual([404, 'CONVERSATION_NOT_FOUND']);
    const ghost = await turn(carol, { linkedConversationId: 'inexistante' });
    expect([ghost.status, await code(ghost)]).toEqual([404, 'CONVERSATION_NOT_FOUND']);
  });

  it('une conversation agent rattachée à une conversation ne sert pas pour une autre', async () => {
    env.AGENT_MESSAGING_ENABLED = true;
    const first = (await (await turn(alice, { linkedConversationId: direct })).json()) as { conversationId: string };
    const res = await turn(alice, { linkedConversationId: group, conversationId: first.conversationId });
    expect(res.status).toBe(404);
  });

  it('après une sortie du groupe, la conversation de l’assistant ne se relit plus', async () => {
    env.AGENT_MESSAGING_ENABLED = true;
    process.env.AI_PROVIDER = 'fake';
    const out = (await (await turn(carol, { linkedConversationId: group, action: 'summarize', message: 'Résume' })).json()) as { conversationId: string };
    const read = () => testRequest(app, `/api/agent/conversations/${out.conversationId}/messages`, { headers: headers(carol.token) });
    expect((await read()).status).toBe(200);
    await db.delete(schema.conversationParticipants).where(and(eq(schema.conversationParticipants.conversationId, group), eq(schema.conversationParticipants.userId, carol.userId)));
    expect((await read()).status).toBe(404);
    await db.insert(schema.conversationParticipants).values({ conversationId: group, userId: carol.userId });
  });

  it('groupe : aucune recherche ni carte depuis cette surface, aucun message posté', async () => {
    env.AGENT_MESSAGING_ENABLED = true;
    const snapshotsBefore = (await db.select().from(schema.matchingSnapshots).where(eq(schema.matchingSnapshots.userId, alice.userId))).length;
    const before = await countMessages(group);
    const res = await turn(alice, { linkedConversationId: group, message: 'Trouve-moi une femme de 30 ans dans ce groupe', action: 'rephrase' });
    expect(res.status).toBe(200);
    const out = (await res.json()) as Record<string, unknown>;
    expect(out).not.toHaveProperty('confirmation');
    expect(out).not.toHaveProperty('results');
    expect((await db.select().from(schema.matchingSnapshots).where(eq(schema.matchingSnapshots.userId, alice.userId))).length).toBe(snapshotsBefore);
    expect(await countMessages(group)).toBe(before);
    // Les routes de la surface messagerie ne connaissent ni recherche ni carte.
    expect((await post(alice.token, '/api/agent/messaging/searches', { linkedConversationId: group })).status).toBe(404);
  });
});
