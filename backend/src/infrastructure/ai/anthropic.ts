/**
 * #348-c — Adaptateur Anthropic (Messages API, SDK officiel). Même contrat que les autres :
 * aucun outil déclaré, JSON brut renvoyé, validation Zod chez l'appelant.
 */
import Anthropic from '@anthropic-ai/sdk';
import { extractJsonObject, type StructuredLlm, type StructuredLlmRequest, type StructuredLlmResult } from './structured-llm';

export type AnthropicConfig = { model: string; apiKey: string; baseUrl?: string; maxTokens?: number };

/** Sortie courte attendue (un objet de critères) : plafond bas, pas besoin de streaming. */
export const ANTHROPIC_MAX_TOKENS = 2048;

export function createAnthropicLlm(config: AnthropicConfig, client?: Anthropic): StructuredLlm {
  // Les nouvelles tentatives sont gérées par l'appelant (repli déterministe) : pas de retry SDK,
  // pour que le délai du tour reste borné par AI_TIMEOUT_MS.
  const sdk = client ?? new Anthropic({ apiKey: config.apiKey, ...(config.baseUrl ? { baseURL: config.baseUrl } : {}), maxRetries: 0 });
  return {
    provider: 'anthropic',
    model: config.model,
    async complete(req: StructuredLlmRequest): Promise<StructuredLlmResult> {
      const started = Date.now();
      const latency = () => Date.now() - started;
      try {
        const response = await sdk.messages.create({
          model: config.model,
          max_tokens: config.maxTokens ?? ANTHROPIC_MAX_TOKENS,
          system: req.system,
          messages: [{ role: 'user', content: req.user }],
        }, { timeout: req.timeoutMs });
        // Toujours lire stop_reason avant le contenu : un refus arrive en HTTP 200.
        if (response.stop_reason === 'refusal') return { ok: false, error: { kind: 'refusal' }, latencyMs: latency() };
        const text = response.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
        const usage = { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
        try {
          return { ok: true, json: extractJsonObject(text), latencyMs: latency(), usage };
        } catch (err) {
          return { ok: false, error: { kind: 'invalid_output', detail: err instanceof Error ? err.message : 'JSON illisible' }, latencyMs: latency() };
        }
      } catch (err) {
        if (err instanceof Anthropic.APIConnectionTimeoutError) return { ok: false, error: { kind: 'timeout' }, latencyMs: latency() };
        if (err instanceof Anthropic.APIError) return { ok: false, error: { kind: 'unavailable', status: err.status }, latencyMs: latency() };
        return { ok: false, error: { kind: 'unavailable' }, latencyMs: latency() };
      }
    },
  };
}
