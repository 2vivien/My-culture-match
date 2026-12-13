/**
 * #346 — Conversations de l'agent, persistées côté serveur. Lecture, liste et suppression ;
 * l'écriture d'un tour passe par la surface concernée (ex. POST /love/conversation).
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { requireAuth } from '../auth/require-auth';
import { AGENT_SURFACES } from './agent.schema';
import {
  conversationNotFound, createAgentConversation, deleteAgentConversation, getOwnedConversation, listAgentConversations, listAgentMessages,
  listPendingSignals, rejectAgentSignal,
} from './agent.repository';
import { agentTurnSchema } from './agent.turn';
import { runOnboardingTurn, toProposal } from './onboarding-turn';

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
  const found = await getOwnedConversation(userId, c.req.param('id'));
  if (!found) throw conversationNotFound();
  return c.json(conversationDto(found), 200);
});

agentRoutes.get('/agent/conversations/:id/messages', zValidator('query', messagesSchema), async (c) => {
  const { userId } = c.get('auth');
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

export { agentRoutes };
