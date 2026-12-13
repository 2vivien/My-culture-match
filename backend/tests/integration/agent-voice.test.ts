/** #349-c — Voix : dictée relue avant envoi, audio jamais stocké, quota dédié, lecture optionnelle. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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

type Turn = { conversationId: string };
let alice: { token: string; userId: string };
let bob: { token: string; userId: string };

beforeAll(async () => {
  await redis.flushall();
  alice = await onboardLoveUser('voice-a');
  bob = await onboardLoveUser('voice-b');
});
afterAll(async () => {
  delete process.env.STT_PROVIDER;
  delete process.env.TTS_PROVIDER;
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

const upload = (token: string, blob: Blob, extra: Record<string, string> = {}) => {
  const form = new FormData();
  form.append('audio', blob, 'dictee.webm');
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  return testRequest(app, '/api/agent/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
};
const webm = (size = 2048) => new Blob([new Uint8Array(size)], { type: 'audio/webm;codecs=opus' });
const code = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code;

describe('#349-c : dictée', () => {
  it('sans fournisseur configuré : 503 STT_UNAVAILABLE', async () => {
    delete process.env.STT_PROVIDER;
    const res = await upload(alice.token, webm());
    expect(res.status).toBe(503);
    expect(await code(res)).toBe('STT_UNAVAILABLE');
  });

  it('renvoie le texte à relire, sans rien enregistrer', async () => {
    process.env.STT_PROVIDER = 'fake';
    const before = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.userId, alice.userId));
    const res = await upload(alice.token, webm(), { durationMs: '4200', lang: 'fr' });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(await res.json()).toEqual({ text: 'transcription de test', lang: 'fr', durationMs: 4200, sttStatus: 'ok', provider: 'fake' });
    const after = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.userId, alice.userId));
    expect(after).toHaveLength(before.length);
  });

  it('refuse un mauvais type MIME, un fichier trop lourd ou trop long', async () => {
    process.env.STT_PROVIDER = 'fake';
    const mp3 = await upload(alice.token, new Blob([new Uint8Array(100)], { type: 'audio/mpeg' }));
    expect([mp3.status, await code(mp3)]).toEqual([415, 'AUDIO_TYPE_UNSUPPORTED']);
    const heavy = await upload(alice.token, webm(5 * 1024 * 1024 + 1));
    expect([heavy.status, await code(heavy)]).toEqual([413, 'AUDIO_TOO_LARGE']);
    const long = await upload(alice.token, webm(), { durationMs: '61000' });
    expect([long.status, await code(long)]).toEqual([413, 'AUDIO_TOO_LONG']);
  });

  it('quota stt dédié par jour : 429 au-delà de la limite', async () => {
    process.env.STT_PROVIDER = 'fake';
    await redis.set(`agent:stt:${bob.userId}:${new Date().toISOString().slice(0, 10)}`, '30');
    const res = await upload(bob.token, webm());
    expect([res.status, await code(res)]).toEqual([429, 'STT_QUOTA_EXCEEDED']);
    await redis.del(`agent:stt:${bob.userId}:${new Date().toISOString().slice(0, 10)}`);
  });

  it('le message envoyé garde seulement les métadonnées audio, et ses signaux la provenance transcript', async () => {
    const audio = { durationMs: 4200, mime: 'audio/webm', lang: 'fr', sttStatus: 'ok', sttProvider: 'fake' };
    const res = await post(alice.token, '/api/love/conversation', { clientMessageId: `v-${unique()}`, message: 'une femme entre 25 et 35 ans', channel: 'audio_transcript', audio });
    expect(res.status, await res.clone().text()).toBe(200);
    const { conversationId } = (await res.json()) as Turn;
    const [msg] = await db.select().from(schema.agentMessages).where(and(eq(schema.agentMessages.conversationId, conversationId), eq(schema.agentMessages.role, 'user')));
    expect(msg!.channel).toBe('audio_transcript');
    expect(msg!.audio).toEqual(audio);
    const signals = await db.select().from(schema.agentSignals).where(eq(schema.agentSignals.conversationId, conversationId));
    expect(signals.length).toBeGreaterThan(0);
    expect(signals.every((s) => s.provenance === 'transcript' || s.provenance === 'inference')).toBe(true);
    // Des métadonnées audio sur un message tapé sont refusées.
    const typed = await post(alice.token, '/api/love/conversation', { clientMessageId: `v-${unique()}`, message: 'un homme', audio });
    expect(typed.status).toBe(400);
  });
});

describe('#349-c : lecture à voix haute', () => {
  it('lit un message de l’agent de l’utilisateur ; ni celui d’un autre, ni un message utilisateur', async () => {
    process.env.TTS_PROVIDER = 'fake';
    const { conversationId } = (await (await post(alice.token, '/api/love/conversation', { clientMessageId: `t-${unique()}`, message: 'un homme' })).json()) as Turn;
    const rows = await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, conversationId));
    const reply = rows.find((r) => r.role === 'assistant')!;
    const mine = rows.find((r) => r.role === 'user')!;
    const ok = await post(alice.token, `/api/agent/messages/${reply.id}/speech`, {});
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('audio/mpeg');
    expect((await post(bob.token, `/api/agent/messages/${reply.id}/speech`, {})).status).toBe(404);
    expect((await post(alice.token, `/api/agent/messages/${mine.id}/speech`, {})).status).toBe(404);
    delete process.env.TTS_PROVIDER;
    const off = await post(alice.token, `/api/agent/messages/${reply.id}/speech`, {});
    expect([off.status, await code(off)]).toEqual([503, 'TTS_UNAVAILABLE']);
  });
});
