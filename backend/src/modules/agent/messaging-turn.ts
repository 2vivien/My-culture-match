/**
 * #349-d — Tour de l'assistant de messagerie. Hors zone LLM : contrôle d'accès, lecture des
 * messages que la personne peut déjà lire, persistance dans agent_messages. Rien n'est jamais
 * inséré dans `messages` : les autres participants ne voient pas l'assistant.
 */
import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../shared/utils/AppError';
import { canAccessConversation } from '../messages/conversation-access';
import { getMessages } from '../messages/messages.service';
import { appendAgentMessage } from './agent.repository';
import { consumeAgentQuota } from './agent.quota';
import { beginAgentTurn, withTurnLock } from './agent.turn';
import { MESSAGING_ACTIONS, runMessagingAssistant, type MessagingAction } from './messaging-assistant';

export const messagingTurnSchema = z.object({
  conversationId: z.string().trim().min(1).max(64).optional(),
  linkedConversationId: z.string().trim().min(1).max(64),
  clientMessageId: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(1000),
  action: z.enum(MESSAGING_ACTIONS),
  targetLang: z.string().regex(/^[a-z]{2}$/).optional(),
}).strict();
export type MessagingTurnInput = z.infer<typeof messagingTurnSchema>;

export type MessagingTurnResult = { conversationId: string; action: MessagingAction; reply: string; ok: boolean };

export const ASSISTANT_UNAVAILABLE_REPLY = 'L’assistant n’est pas disponible pour le moment. Ton brouillon n’a pas été modifié.';
const SUMMARY_WINDOW = 30;

/**
 * Extrait envoyé au modèle pour un résumé. Les autres participants n'y figurent que sous un
 * pseudonyme (« Participant 1 », « Participant 2 »…, dans l'ordre d'apparition) : ni nom ni
 * identifiant ne part chez le fournisseur. Seuls les textes sont transmis.
 */
export function buildTranscript(messages: Array<{ senderId: string; type: string; text?: string | null }>, userId: string): string {
  const aliases = new Map<string, string>();
  const alias = (senderId: string) => {
    if (senderId === userId) return 'Moi';
    if (!aliases.has(senderId)) aliases.set(senderId, `Participant ${aliases.size + 1}`);
    return aliases.get(senderId)!;
  };
  return messages.filter((m) => m.type === 'text' && m.text).map((m) => `${alias(m.senderId)} : ${m.text}`).join('\n');
}

export const messagingDisabled = () => AppError.notFound('Assistant indisponible', 'AGENT_MESSAGING_DISABLED');

export async function runMessagingTurn(userId: string, input: MessagingTurnInput): Promise<MessagingTurnResult> {
  if (!env.AGENT_MESSAGING_ENABLED) throw messagingDisabled();
  // Même contrôle que la messagerie (appartenance + blocages) ; un refus est indiscernable d'une absence.
  if (!(await canAccessConversation(input.linkedConversationId, userId))) {
    throw AppError.notFound('Conversation introuvable', 'CONVERSATION_NOT_FOUND');
  }
  return withTurnLock(userId, 'messaging', input.clientMessageId, () => runTurn(userId, input));
}

async function runTurn(userId: string, input: MessagingTurnInput): Promise<MessagingTurnResult> {
  const { conversationId } = await beginAgentTurn(userId, 'messaging', { ...input, channel: 'text' }, { linkedConversationId: input.linkedConversationId });
  const refund = await consumeAgentQuota('messaging', userId);

  let transcript: string | undefined;
  if (input.action === 'summarize') {
    const { messages } = await getMessages(input.linkedConversationId, userId, undefined, SUMMARY_WINDOW);
    transcript = buildTranscript(messages.reverse(), userId);
  }
  const out = await runMessagingAssistant({ action: input.action, draft: input.message, transcript, targetLang: input.targetLang });
  if (!out.ok) await refund();
  const reply = out.ok ? out.text : ASSISTANT_UNAVAILABLE_REPLY;
  await appendAgentMessage(userId, conversationId, { role: out.ok ? 'assistant' : 'notice', content: reply });
  return { conversationId, action: input.action, reply, ok: out.ok };
}
