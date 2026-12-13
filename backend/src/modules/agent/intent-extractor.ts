/**
 * #348 — Extracteur d'intention : connaît le schéma des critères, aucun provider.
 *
 * - N'envoie au modèle que les tours de l'utilisateur (12 au plus) : ni prénom, ni profil,
 *   ni identifiant, ni réponse de l'assistant (pas de réinjection).
 * - Valide toujours la sortie avec Zod, après chaque provider ; le mode JSON du provider ne suffit pas.
 * - Toute erreur (délai, indisponibilité, sortie invalide, refus) retombe sur l'analyse
 *   déterministe, marquée `degraded`. Jamais d'appel moteur, jamais de classement de secours.
 */
import { createStructuredLlm, resolveAiConfig } from '../../infrastructure/ai/config';
import type { LlmError, StructuredLlm } from '../../infrastructure/ai/structured-llm';
import { LOVE_INTENT_PROMPT_VERSION, LOVE_INTENT_SYSTEM_PROMPT } from '../../infrastructure/ai/prompts/love-intent.v1';
import { aiInvalidOutputTotal, aiRequestsTotal } from '../../infrastructure/monitoring/metrics';
import { logger } from '../../middleware/logger';
import { criteriaSchema, deterministicParse, type LoveSearchCriteria } from '../love/love.criteria';

export const INTENT_SCHEMA_VERSION = 1;
export const MAX_USER_TURNS = 12;

export type IntentExtractionMeta = {
  provider: string;
  model: string;
  promptVersion: string;
  schemaVersion: number;
  latencyMs: number;
  /** Vrai si la sortie vient de l'analyse déterministe faute de modèle utilisable. */
  degraded: boolean;
  error?: LlmError['kind'];
};

export type IntentExtraction = { criteria: LoveSearchCriteria; meta: IntentExtractionMeta };

export interface IntentExtractor {
  extract(input: { userTurns: string[]; locale: 'fr' }): Promise<IntentExtraction>;
}

const DETERMINISTIC = { provider: 'deterministic', model: 'rules' } as const;

export function createIntentExtractor(llm: StructuredLlm | null, timeoutMs: number): IntentExtractor {
  return {
    async extract({ userTurns }) {
      const turns = userTurns.slice(-MAX_USER_TURNS);
      const text = turns.join('\n');
      const fallback = (error?: LlmError['kind'], latencyMs = 0, source: { provider: string; model: string } = DETERMINISTIC): IntentExtraction => ({
        criteria: deterministicParse(text),
        meta: { ...source, promptVersion: LOVE_INTENT_PROMPT_VERSION, schemaVersion: INTENT_SCHEMA_VERSION, latencyMs, degraded: Boolean(error), ...(error ? { error } : {}) },
      });
      if (!llm) return fallback();

      const source = { provider: llm.provider, model: llm.model };
      const result = await llm.complete({ schemaName: 'love_intent', system: LOVE_INTENT_SYSTEM_PROMPT, user: text, timeoutMs });
      if (!result.ok) {
        aiRequestsTotal.inc({ ...source, outcome: result.error.kind });
        if (result.error.kind === 'invalid_output') aiInvalidOutputTotal.inc(source);
        return fallback(result.error.kind, result.latencyMs, source);
      }
      const parsed = criteriaSchema.safeParse(result.json);
      if (!parsed.success) {
        aiRequestsTotal.inc({ ...source, outcome: 'invalid_output' });
        aiInvalidOutputTotal.inc(source);
        return fallback('invalid_output', result.latencyMs, source);
      }
      aiRequestsTotal.inc({ ...source, outcome: 'ok' });
      // Coût par tour, pour comparer les providers (aucun contenu journalisé).
      logger.info({ ...source, latencyMs: result.latencyMs, usage: result.usage ?? null, promptVersion: LOVE_INTENT_PROMPT_VERSION }, 'extraction d’intention');
      return {
        criteria: parsed.data,
        meta: { ...source, promptVersion: LOVE_INTENT_PROMPT_VERSION, schemaVersion: INTENT_SCHEMA_VERSION, latencyMs: result.latencyMs, degraded: false },
      };
    },
  };
}

/** Extracteur selon la configuration courante (relue à chaque appel). */
export function extractLoveIntent(input: { userTurns: string[]; locale: 'fr' }): Promise<IntentExtraction> {
  const config = resolveAiConfig();
  return createIntentExtractor(createStructuredLlm(config), config?.timeoutMs ?? 8000).extract(input);
}
