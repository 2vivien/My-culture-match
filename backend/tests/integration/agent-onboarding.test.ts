/** #349-b — Onboarding assisté : l'agent propose, l'utilisateur confirme ; seule la route d'onboarding écrit le profil. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { recordAgentSignals } from '../../src/modules/agent/agent.repository';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import { closeModerationQueue } from '../../src/modules/moderation/moderation.queue';
import { closeCultureEngineQueue } from '../../src/modules/culture-engine/batch.queue';

const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
const headers = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });
const post = (token: string, path: string, body?: unknown) => testRequest(app, path, { method: 'POST', headers: headers(token), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = (token: string, path: string) => testRequest(app, path, { headers: headers(token) });

type Account = { token: string; userId: string; email: string };
type Proposal = { signalId: string; field: string; value: unknown; provenance: string };

/** Compte connecté, profil pas encore rempli. */
async function signIn(prefix: string): Promise<Account> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.49.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200) + 1}`;
  await testRequest(app, '/api/auth/send-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email }) });
  const code = (JSON.parse((await redis.get(`otp:${email}`)) ?? '{}') as { code: string }).code;
  const verify = await testRequest(app, '/api/auth/verify-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email, code }) });
  const { token } = (await verify.json()) as { token: string };
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  return { token, userId: user!.id, email };
}

const profileOf = async (userId: string) => {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return { gender: u!.gender, intention: u!.intention, languages: u!.languages, profileCompleted: u!.profileCompleted };
};
const turn = (a: Account, message: string, conversationId?: string) =>
  post(a.token, '/api/agent/onboarding/turns', { clientMessageId: `c-${unique()}`, message, ...(conversationId ? { conversationId } : {}) });
const onboard = (a: Account, overrides: Record<string, unknown> = {}) => post(a.token, '/api/onboarding', {
  email: a.email, name: 'Awa', username: `awa${unique()}`, avatarSeed: 'seed', gender: 'female', seeking: 'love', birthdate: '1995-06-15',
  roots: { country: 'Sénégal' }, languages: ['Français', 'Wolof'], intention: 'dating', acceptedTermsAt: new Date().toISOString(), ...overrides,
});

let alice: Account;
let bob: Account;
beforeAll(async () => {
  await redis.flushall();
  alice = await signIn('onb-a');
  bob = await signIn('onb-b');
});
afterAll(async () => {
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

describe('#349-b : onboarding assisté', () => {
  it('un tour propose des valeurs sans rien écrire dans le profil', async () => {
    const before = await profileOf(alice.userId);
    const res = await turn(alice, 'Je suis une femme, je parle français et wolof, je viens du Sénégal et je cherche l’amour');
    expect(res.status, await res.clone().text()).toBe(200);
    const out = (await res.json()) as { reply: string; proposals: Proposal[]; missing: string[] };
    const byField = Object.fromEntries(out.proposals.map((p) => [p.field, p.value]));
    expect(byField).toMatchObject({ gender: 'female', languages: ['Français', 'Wolof'], rootsCountry: 'Sénégal', intention: 'dating' });
    expect(out.missing).toEqual([]);
    expect(await profileOf(alice.userId)).toEqual(before);

    const pending = (await (await get(alice.token, '/api/agent/signals?surface=onboarding')).json()) as { proposals: Proposal[] };
    expect(pending.proposals.map((p) => p.field).sort()).toEqual(['gender', 'intention', 'languages', 'rootsCountry']);
  });

  it('un signal en inférence ne modifie jamais users, même après un nouveau tour', async () => {
    const first = (await (await turn(bob, 'je parle anglais')).json()) as { conversationId: string };
    const [msg] = await db.select().from(schema.agentMessages).where(and(eq(schema.agentMessages.conversationId, first.conversationId), eq(schema.agentMessages.role, 'user'))).limit(1);
    await recordAgentSignals(bob.userId, first.conversationId, msg!.id, [{ feature: 'gender', value: 'male', confidence: 0.4, provenance: 'inference' }], { provider: 'test', model: 'test', promptVersion: 't' }, 1);
    await turn(bob, 'et je viens du Mali', first.conversationId);
    expect((await profileOf(bob.userId)).gender).toBeNull();
  });

  it('refuser une proposition la passe à rejected, profil inchangé ; celle d’un autre est introuvable', async () => {
    const pending = (await (await get(alice.token, '/api/agent/signals?surface=onboarding')).json()) as { proposals: Proposal[] };
    const lang = pending.proposals.find((p) => p.field === 'languages')!;
    expect((await post(bob.token, `/api/agent/signals/${lang.signalId}/reject`)).status).toBe(404);
    const res = await post(alice.token, `/api/agent/signals/${lang.signalId}/reject`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ signalId: lang.signalId, status: 'rejected' });
    const [row] = await db.select().from(schema.agentSignals).where(eq(schema.agentSignals.id, lang.signalId));
    expect(row!.status).toBe('rejected');
    expect((await profileOf(alice.userId)).languages).toBeNull();
    const after = (await (await get(alice.token, '/api/agent/signals?surface=onboarding')).json()) as { proposals: Proposal[] };
    expect(after.proposals.map((p) => p.field)).not.toContain('languages');
  });

  it('valider le formulaire confirme les valeurs reprises et rejette celles changées', async () => {
    const res = await onboard(bob, { gender: 'female', roots: { country: 'Mali' }, languages: ['Anglais'] });
    expect(res.status, await res.clone().text()).toBe(201);
    const signals = await db.select().from(schema.agentSignals).where(eq(schema.agentSignals.userId, bob.userId));
    const status = (feature: string) => signals.filter((s) => s.feature === feature).map((s) => s.status);
    expect(status('gender')).toEqual(['rejected']); // proposé « male » en inférence, l'utilisateur a choisi autre chose
    expect(status('languages')).toContain('confirmed');
    expect(status('rootsCountry')).toContain('confirmed');
    expect((await profileOf(bob.userId)).gender).toBe('female');
  });
});
