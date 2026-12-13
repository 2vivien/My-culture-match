/**
 * #346 — Orchestration serveur d'un tour de conversation Love. Hors zone LLM : c'est ici, et
 * non dans la conversation, que l'on persiste les messages et que l'on crée le snapshot de
 * proposition. La zone LLM ne reçoit que les derniers tours de l'utilisateur, relus en base.
 */
import { AppError } from '../../shared/utils/AppError';
import {
  appendAgentMessage, conversationNotFound, createAgentConversation, findConversationByClientMessage, getOwnedConversation, recentUserTurns, recordAgentSignals, replyAfter,
} from '../agent/agent.repository';
import { handleLoveConversation } from './love.conversation';
import type { LoveConversationInput, LoveConversationResult } from './love.conversation.shared';
import { proposeLoveSearch } from './love.search-confirm';

/** Nombre de tours utilisateur relus pour le parseur (même borne que l'ancien contrat client). */
export const LOVE_TURN_WINDOW = 12;

/** `conversationId` dans les détails : le client se resynchronise en relisant la conversation. */
export const turnAlreadyAnswered = (conversationId: string) =>
  AppError.conflict('Ce message a déjà reçu une réponse', 'AGENT_MESSAGE_REPLAYED', { conversationId });

export async function runLoveConversationTurn(userId: string, input: LoveConversationInput): Promise<LoveConversationResult> {
  let conversationId = input.conversationId;
  if (conversationId) {
    const owned = await getOwnedConversation(userId, conversationId);
    if (!owned || owned.surface !== 'love') throw conversationNotFound();
  } else {
    // Premier message rejoué (réponse perdue) : on retrouve sa conversation au lieu d'en ouvrir une seconde.
    conversationId = (await findConversationByClientMessage(userId, 'love', input.clientMessageId)) ?? undefined;
  }
  if (!conversationId) {
    // Titre = début du premier message, pour l'historique ; supprimé avec la conversation.
    conversationId = (await createAgentConversation(userId, 'love', input.message.slice(0, 48))).id;
  }

  const { message, replayed } = await appendAgentMessage(userId, conversationId, {
    role: 'user', content: input.message, channel: input.channel, clientMessageId: input.clientMessageId,
  });
  // Rejeu d'un tour déjà répondu : ni second appel LLM, ni second quota. Après un échec, on retente.
  if (replayed && (await replyAfter(userId, message))) throw turnAlreadyAnswered(conversationId);

  const turns = await recentUserTurns(userId, conversationId, LOVE_TURN_WINDOW);
  const { extraction, ...turn } = await handleLoveConversation(userId, turns);
  if (extraction) {
    // Provenance « transcript » pour ce qui est dit à voix haute : le texte vient de la transcription.
    const spoken = input.channel === 'audio_transcript';
    await recordAgentSignals(userId, conversationId, message.id, extraction.fields.map((f) => ({
      feature: f.field, value: extraction.criteria[f.field], confidence: f.confidence,
      provenance: f.provenance === 'explicit' && spoken ? 'transcript' : f.provenance,
    })), {
      provider: extraction.meta.provider, model: extraction.meta.model, promptVersion: extraction.meta.promptVersion,
      ...(extraction.meta.degraded ? { degraded: true } : {}),
    }, extraction.meta.schemaVersion);
  }
  if (turn.phase === 'proposal') turn.confirmation = await proposeLoveSearch(userId, turn.criteria, conversationId);
  await appendAgentMessage(userId, conversationId, { role: 'assistant', content: turn.reply });
  return { ...turn, conversationId };
}
