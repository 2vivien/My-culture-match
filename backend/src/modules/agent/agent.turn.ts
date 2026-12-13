/**
 * #349 — Ouverture d'un tour de conversation, commune à toutes les surfaces de l'agent :
 * appartenance, rejeu idempotent par `clientMessageId` et enregistrement du message utilisateur.
 * La suite du tour (extraction, réponse) reste propre à chaque surface.
 */
import { z } from 'zod';
import { AppError } from '../../shared/utils/AppError';
import {
  appendAgentMessage, conversationNotFound, createAgentConversation, findConversationByClientMessage, getOwnedConversation, replyAfter,
} from './agent.repository';
import type { AGENT_SURFACES, AgentMessage } from './agent.schema';

type Surface = (typeof AGENT_SURFACES)[number];

/** Un tour = un seul message ; le serveur relit l'historique. */
/** #349-c — Métadonnées d'une dictée : jamais l'audio lui-même. */
export const audioMetaSchema = z.object({
  durationMs: z.number().int().min(0).max(60_000),
  mime: z.enum(['audio/webm', 'audio/ogg']),
  lang: z.string().regex(/^[a-z]{2}$/).optional(),
  sttStatus: z.enum(['ok', 'partial', 'failed']),
  sttProvider: z.string().max(40).optional(),
}).strict();

export const agentTurnSchema = z.object({
  conversationId: z.string().trim().min(1).max(64).optional(),
  clientMessageId: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(1000),
  channel: z.enum(['text', 'audio_transcript']).default('text'),
  audio: audioMetaSchema.optional(),
}).strict().refine((t) => !t.audio || t.channel === 'audio_transcript', { path: ['audio'], message: 'audio réservé au canal audio_transcript' });
export type AgentTurnInput = z.infer<typeof agentTurnSchema>;

/** `conversationId` dans les détails : le client se resynchronise en relisant la conversation. */
export const turnAlreadyAnswered = (conversationId: string) =>
  AppError.conflict('Ce message a déjà reçu une réponse', 'AGENT_MESSAGE_REPLAYED', { conversationId });

/**
 * Retrouve ou crée la conversation, enregistre le message de l'utilisateur. Un rejeu déjà
 * répondu lève 409 (ni second appel au modèle, ni second quota) ; après un échec, le tour est retenté.
 */
export async function beginAgentTurn(
  userId: string, surface: Surface, input: Pick<AgentTurnInput, 'conversationId' | 'clientMessageId' | 'message' | 'channel' | 'audio'>,
  options: { linkedConversationId?: string } = {},
): Promise<{ conversationId: string; message: AgentMessage }> {
  const linked = options.linkedConversationId;
  let conversationId = input.conversationId;
  if (conversationId) {
    const owned = await getOwnedConversation(userId, conversationId);
    // Une conversation rattachée ne sert que pour la conversation de messagerie à laquelle elle est liée.
    if (!owned || owned.surface !== surface || (owned.linkedConversationId ?? undefined) !== linked) throw conversationNotFound();
  } else {
    // Premier message rejoué (réponse perdue) : on retrouve sa conversation au lieu d'en ouvrir une seconde.
    conversationId = (await findConversationByClientMessage(userId, surface, input.clientMessageId, linked)) ?? undefined;
  }
  // Titre = début du premier message, pour l'historique ; supprimé avec la conversation.
  if (!conversationId) conversationId = (await createAgentConversation(userId, surface, input.message.slice(0, 48), linked)).id;

  const { message, replayed } = await appendAgentMessage(userId, conversationId, {
    role: 'user', content: input.message, channel: input.channel, clientMessageId: input.clientMessageId,
    ...(input.audio ? { audio: input.audio } : {}),
  });
  if (replayed && (await replyAfter(userId, message))) throw turnAlreadyAnswered(conversationId);
  return { conversationId, message };
}
