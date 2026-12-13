/**
 * #348 — Port générique d'un LLM à sortie structurée. Ne connaît aucun domaine (rien de Love).
 *
 * Le port n'expose ni outil ni appel de fonction : le modèle ne peut déclencher aucun code.
 * Il renvoie du JSON brut, jamais validé ici : la validation Zod reste chez l'appelant,
 * quel que soit le provider (les « modes JSON » diffèrent d'un provider à l'autre).
 */
export type LlmProviderName = 'openai_compatible' | 'anthropic' | 'fake';

export type StructuredLlmRequest = {
  /** Nom stable de la sortie attendue (journalisation, métriques). */
  schemaName: string;
  /** Description JSON Schema de la sortie, transmise au provider quand il sait l'utiliser. */
  jsonSchema?: object;
  system: string;
  user: string;
  timeoutMs: number;
};

export type LlmError =
  | { kind: 'timeout' }
  | { kind: 'unavailable'; status?: number }
  | { kind: 'invalid_output'; detail: string }
  | { kind: 'refusal' };

export type LlmUsage = { inputTokens?: number; outputTokens?: number };

export type StructuredLlmResult =
  | { ok: true; json: unknown; latencyMs: number; usage?: LlmUsage }
  | { ok: false; error: LlmError; latencyMs: number };

export interface StructuredLlm {
  readonly provider: LlmProviderName;
  readonly model: string;
  complete(req: StructuredLlmRequest): Promise<StructuredLlmResult>;
}

/** Extrait l'objet JSON d'une réponse texte (bloc ```json``` ou premier objet). */
export function extractJsonObject(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const candidate = fenced ?? text.match(/\{[\s\S]*\}/)?.[0];
  if (!candidate) throw new Error('réponse sans objet JSON');
  return JSON.parse(candidate);
}

/** Exécute `run` avec un délai maximal ; un dépassement devient `timeout`, une erreur réseau `unavailable`. */
export async function withTimeout(
  timeoutMs: number, run: (signal: AbortSignal) => Promise<StructuredLlmResult>,
): Promise<StructuredLlmResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await run(controller.signal);
  } catch (err) {
    const latencyMs = Date.now() - started;
    if (controller.signal.aborted) return { ok: false, error: { kind: 'timeout' }, latencyMs };
    void err;
    return { ok: false, error: { kind: 'unavailable' }, latencyMs };
  } finally {
    clearTimeout(timer);
  }
}
