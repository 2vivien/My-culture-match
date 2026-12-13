/** #348 — Adaptateur factice (AI_PROVIDER=fake) : réponses programmées, pour les tests et la démo. */
import type { StructuredLlm, StructuredLlmResult } from './structured-llm';

export function createFakeLlm(
  respond: (req: { system: string; user: string }) => StructuredLlmResult | Promise<StructuredLlmResult> = () => ({ ok: true, json: {}, latencyMs: 0 }),
  model = 'fake-model',
): StructuredLlm {
  return { provider: 'fake', model, complete: async (req) => respond(req) };
}
