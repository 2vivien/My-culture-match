/**
 * #346 — Orchestration serveur d'un tour de conversation Love. Hors zone LLM : c'est ici, et
 * non dans la conversation, que l'on persiste les messages et que l'on crée le snapshot de
 * proposition. La zone LLM ne reçoit que les derniers tours de l'utilisateur, relus en base.
 */
import { appendAgentMessage, recentUserTurns, recordAgentSignals } from '../agent/agent.repository';
import { beginAgentTurn, withTurnLock } from '../agent/agent.turn';
import { assertLoveAdultUser } from './love.admissibility';
import { handleLoveConversation } from './love.conversation';
import type { LoveConversationInput, LoveConversationResult } from './love.conversation.shared';
import { proposeLoveSearch } from './love.search-confirm';

export { turnAlreadyAnswered } from '../agent/agent.turn';

/** Nombre de tours utilisateur relus pour le parseur (même borne que l'ancien contrat client). */
export const LOVE_TURN_WINDOW = 12;

export function runLoveConversationTurn(userId: string, input: LoveConversationInput): Promise<LoveConversationResult> {
  return withTurnLock(userId, 'love', input.clientMessageId, () => runTurn(userId, input));
}

async function runTurn(userId: string, input: LoveConversationInput): Promise<LoveConversationResult> {
  // Avant tout enregistrement : un compte non admissible à Love (mineur compris) ne laisse aucun message.
  await assertLoveAdultUser(userId);
  const { conversationId, message } = await beginAgentTurn(userId, 'love', input);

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
