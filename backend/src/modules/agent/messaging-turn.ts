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

  let transcript: string | undefined;
  if (input.action === 'summarize') {
    const { messages } = await getMessages(input.linkedConversationId, userId, undefined, SUMMARY_WINDOW);
    transcript = messages.reverse().filter((m) => m.type === 'text' && m.text)
      .map((m) => `${m.senderId === userId ? 'Moi' : (m.senderName ?? 'Participant')} : ${m.text}`).join('\n');
  }
  const out = await runMessagingAssistant({ action: input.action, draft: input.message, transcript, targetLang: input.targetLang });
  const reply = out.ok ? out.text : ASSISTANT_UNAVAILABLE_REPLY;
  await appendAgentMessage(userId, conversationId, { role: out.ok ? 'assistant' : 'notice', content: reply });
  return { conversationId, action: input.action, reply, ok: out.ok };
}
