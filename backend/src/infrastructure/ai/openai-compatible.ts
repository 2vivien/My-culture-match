/** #348 — Adaptateur « OpenAI-compatible » (POST {baseUrl}/chat/completions, mode json_object). */
import { extractJsonObject, withTimeout, type StructuredLlm, type StructuredLlmRequest, type StructuredLlmResult } from './structured-llm';

export type OpenAiCompatibleConfig = { model: string; apiKey: string; baseUrl?: string };

export const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';

export function createOpenAiCompatibleLlm(config: OpenAiCompatibleConfig): StructuredLlm {
  const baseUrl = (config.baseUrl ?? DEFAULT_OPENAI_BASE_URL).replace(/\/$/, '');
  return {
    provider: 'openai_compatible',
    model: config.model,
    complete: (req: StructuredLlmRequest) => withTimeout(req.timeoutMs, async (signal): Promise<StructuredLlmResult> => {
      const started = Date.now();
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          model: config.model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: req.system }, { role: 'user', content: req.user }],
        }),
      });
      const latencyMs = Date.now() - started;
      if (!response.ok) return { ok: false, error: { kind: 'unavailable', status: response.status }, latencyMs };
      const data = await response.json() as {
        choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const message = data.choices?.[0]?.message;
      if (message?.refusal) return { ok: false, error: { kind: 'refusal' }, latencyMs };
      const usage = { inputTokens: data.usage?.prompt_tokens, outputTokens: data.usage?.completion_tokens };
      try {
        return { ok: true, json: extractJsonObject(message?.content ?? ''), latencyMs, usage };
      } catch (err) {
        return { ok: false, error: { kind: 'invalid_output', detail: err instanceof Error ? err.message : 'JSON illisible' }, latencyMs };
      }
    }),
  };
}
