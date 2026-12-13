/**
 * #346 — Conversations de l'agent, persistées côté serveur. Lecture, liste et suppression ;
 * l'écriture d'un tour passe par la surface concernée (ex. POST /love/conversation).
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { requireAuth } from '../auth/require-auth';
import { AGENT_SURFACES } from './agent.schema';
import {
  conversationNotFound, createAgentConversation, deleteAgentConversation, getOwnedConversation, getOwnedMessage, listAgentConversations, listAgentMessages,
  listPendingSignals, rejectAgentSignal,
} from './agent.repository';
import { agentTurnSchema } from './agent.turn';
import { runOnboardingTurn, toProposal } from './onboarding-turn';
import { MAX_AUDIO_BYTES, speakMessage, transcribeForUser } from './agent.speech';
import { AppError } from '../../shared/utils/AppError';
import { messagingTurnSchema, runMessagingTurn } from './messaging-turn';
import { canAccessConversation } from '../messages/conversation-access';
import type { AgentConversation } from './agent.schema';

/**
 * Une conversation agent rattachée à une conversation de messagerie (#349-d) ne se relit que tant
 * que la personne y a encore accès (sortie du groupe, blocage) : sinon 404, comme une absence.
 */
async function readableConversation(userId: string, conversationId: string): Promise<AgentConversation> {
  const found = await getOwnedConversation(userId, conversationId);
  if (!found) throw conversationNotFound();
  if (found.linkedConversationId && !(await canAccessConversation(found.linkedConversationId, userId))) throw conversationNotFound();
  return found;
}

const surfaceSchema = z.enum(AGENT_SURFACES);
const createSchema = z.object({ surface: surfaceSchema, title: z.string().trim().min(1).max(120).optional() }).strict();
const listSchema = z.object({ surface: surfaceSchema.default('love'), limit: z.coerce.number().int().min(1).max(100).optional() });
const messagesSchema = z.object({ before: z.coerce.date().optional(), limit: z.coerce.number().int().min(1).max(200).optional() });

const conversationDto = (c: { id: string; surface: string; status: string; title: string | null; createdAt: Date; updatedAt: Date }) =>
  ({ id: c.id, surface: c.surface, status: c.status, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt });

const agentRoutes = new Hono();
agentRoutes.use('*', requireAuth);

agentRoutes.post('/agent/conversations', zValidator('json', createSchema), async (c) => {
  const { userId } = c.get('auth');
  const { surface, title } = c.req.valid('json');
  return c.json(conversationDto(await createAgentConversation(userId, surface, title)), 201);
});

agentRoutes.get('/agent/conversations', zValidator('query', listSchema), async (c) => {
  const { userId } = c.get('auth');
  const { surface, limit } = c.req.valid('query');
  return c.json({ conversations: (await listAgentConversations(userId, surface, limit)).map(conversationDto) }, 200);
});

agentRoutes.get('/agent/conversations/:id', async (c) => {
  const { userId } = c.get('auth');
  return c.json(conversationDto(await readableConversation(userId, c.req.param('id'))), 200);
});

agentRoutes.get('/agent/conversations/:id/messages', zValidator('query', messagesSchema), async (c) => {
  const { userId } = c.get('auth');
  await readableConversation(userId, c.req.param('id'));
  const rows = await listAgentMessages(userId, c.req.param('id'), c.req.valid('query'));
  return c.json({
    messages: rows.map((m) => ({ id: m.id, role: m.role, content: m.content, channel: m.channel, clientMessageId: m.clientMessageId, createdAt: m.createdAt })),
  }, 200);
});

agentRoutes.delete('/agent/conversations/:id', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await deleteAgentConversation(userId, c.req.param('id')), 200);
});

/** #349-b — Onboarding assisté : un tour propose des valeurs, n'écrit jamais le profil. */
agentRoutes.post('/agent/onboarding/turns', zValidator('json', agentTurnSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await runOnboardingTurn(userId, c.req.valid('json')), 200);
});

/** Propositions en attente d'une surface (préremplissage du formulaire). */
agentRoutes.get('/agent/signals', zValidator('query', z.object({ surface: surfaceSchema })), async (c) => {
  const { userId } = c.get('auth');
  const rows = await listPendingSignals(userId, c.req.valid('query').surface);
  return c.json({ proposals: rows.map(toProposal) }, 200);
});

/** L'utilisateur refuse une proposition : signal `rejected`, profil inchangé. */
agentRoutes.post('/agent/signals/:id/reject', async (c) => {
  const { userId } = c.get('auth');
  const row = await rejectAgentSignal(userId, c.req.param('id'));
  return c.json({ signalId: row.id, status: row.status }, 200);
});

/**
 * #349-c — Dictée : multipart `audio` (webm ou ogg, 60 s et 5 Mo au plus), `durationMs`, `lang`.
 * Le texte revient pour relecture ; rien n'est enregistré ici.
 */
// La limite porte sur les octets réellement lus : un envoi sans Content-Length (chunked) est
// coupé au même seuil au lieu d'être mis en mémoire en entier par formData().
const audioBodyLimit = bodyLimit({
  maxSize: MAX_AUDIO_BYTES + 64 * 1024,
  onError: () => { throw new AppError(413, 'AUDIO_TOO_LARGE', 'Enregistrement trop lourd (5 Mo au plus)'); },
});

agentRoutes.post('/agent/transcriptions', audioBodyLimit, async (c) => {
  const { userId } = c.get('auth');
  const form = await c.req.formData().catch(() => null);
  const file = form?.get('audio');
  if (!form || !(file instanceof File)) throw AppError.badRequest('Champ audio manquant', 'AUDIO_MISSING');
  const durationRaw = form.get('durationMs');
  const durationMs = typeof durationRaw === 'string' && durationRaw !== '' ? Number(durationRaw) : undefined;
  if (durationMs !== undefined && (!Number.isFinite(durationMs) || durationMs < 0)) throw AppError.badRequest('Durée invalide', 'AUDIO_DURATION_INVALID');
  const lang = form.get('lang');
  return c.json(await transcribeForUser(userId, {
    bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type, durationMs,
    ...(typeof lang === 'string' && /^[a-z]{2}$/.test(lang) ? { lang } : {}),
  }), 200);
});

/** Lecture à voix haute d'un message de l'agent (optionnelle). Flux non stocké. */
agentRoutes.post('/agent/messages/:id/speech', async (c) => {
  const { userId } = c.get('auth');
  const message = await getOwnedMessage(userId, c.req.param('id'));
  if (message) await readableConversation(userId, message.conversationId);
  const { audio, mime } = await speakMessage(userId, c.req.param('id'));
  return c.body(new Uint8Array(audio), 200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
});

/**
 * #349-d — Assistant privé de messagerie (flag AGENT_MESSAGING_ENABLED, désactivé par défaut).
 * Reformuler, traduire, résumer ce que la personne peut déjà lire ; jamais d'envoi en son nom.
 */
agentRoutes.post('/agent/messaging/turns', zValidator('json', messagingTurnSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await runMessagingTurn(userId, c.req.valid('json')), 200);
});

export { agentRoutes };
