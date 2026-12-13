/**
 * #349-d — Assistant privé de messagerie (zone LLM). Reçoit un brouillon ou un extrait de
 * conversation déjà lisible par la personne, renvoie un texte pour elle seule. Aucune écriture,
 * aucun accès au moteur Love (garde d'architecture).
 */
import { z } from 'zod';
import { createStructuredLlm, resolveAiConfig } from '../../infrastructure/ai/config';
import { MESSAGING_ASSISTANT_PROMPT_VERSION, MESSAGING_ASSISTANT_SYSTEM_PROMPT } from '../../infrastructure/ai/prompts/messaging-assistant.v1';
import type { LlmError, StructuredLlm } from '../../infrastructure/ai/structured-llm';

export const MESSAGING_ACTIONS = ['rephrase', 'translate', 'summarize'] as const;
export type MessagingAction = (typeof MESSAGING_ACTIONS)[number];

export type MessagingAssistantInput = { action: MessagingAction; draft: string; transcript?: string; targetLang?: string };
export type MessagingAssistantResult =
  | { ok: true; text: string; provider: string; model: string; promptVersion: string }
  | { ok: false; error: LlmError['kind'] | 'not_configured' };

const outputSchema = z.object({ text: z.string().trim().min(1).max(4000) }).strict();

function userPrompt(input: MessagingAssistantInput): string {
  if (input.action === 'summarize') return `Tâche : summarize.\nConsigne de la personne : ${input.draft}\nConversation :\n${input.transcript ?? ''}`;
  if (input.action === 'translate') return `Tâche : translate vers « ${input.targetLang ?? 'en'} ».\nBrouillon :\n${input.draft}`;
  return `Tâche : rephrase.\nBrouillon :\n${input.draft}`;
}

export function createMessagingAssistant(llm: StructuredLlm | null, timeoutMs: number) {
  return {
    async run(input: MessagingAssistantInput): Promise<MessagingAssistantResult> {
      if (!llm) return { ok: false, error: 'not_configured' };
      const result = await llm.complete({ schemaName: 'messaging_assistant', system: MESSAGING_ASSISTANT_SYSTEM_PROMPT, user: userPrompt(input), timeoutMs });
      if (!result.ok) return { ok: false, error: result.error.kind };
      const parsed = outputSchema.safeParse(result.json);
      if (!parsed.success) return { ok: false, error: 'invalid_output' };
      return { ok: true, text: parsed.data.text, provider: llm.provider, model: llm.model, promptVersion: MESSAGING_ASSISTANT_PROMPT_VERSION };
    },
  };
}

export function runMessagingAssistant(input: MessagingAssistantInput): Promise<MessagingAssistantResult> {
  const config = resolveAiConfig();
  return createMessagingAssistant(createStructuredLlm(config), config?.timeoutMs ?? 8000).run(input);
}
