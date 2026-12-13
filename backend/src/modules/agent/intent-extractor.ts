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
import { LOVE_INTENT_PROMPT_VERSION, LOVE_INTENT_SYSTEM_PROMPT } from '../../infrastructure/ai/prompts/love-intent.v2';
import { z } from 'zod';
import { aiInvalidOutputTotal, aiRequestsTotal } from '../../infrastructure/monitoring/metrics';
import { logger } from '../../middleware/logger';
import { criteriaSchema, deterministicParse, type LoveSearchCriteria } from '../love/love.criteria';

export const INTENT_SCHEMA_VERSION = 2;
/** Confiance plafond d'un signal issu de l'analyse déterministe (règles, pas de compréhension). */
export const DETERMINISTIC_CONFIDENCE = 0.5;

/** Sortie attendue du modèle (v2). Validée ici, après le provider, jamais déléguée à son mode JSON. */
export const intentExtractionSchema = z.object({
  criteria: criteriaSchema,
  fields: z.array(z.object({
    field: z.string().max(40),
    provenance: z.enum(['explicit', 'inference']),
    confidence: z.number().min(0).max(1),
  }).strict()).max(20),
  uncertainties: z.array(z.object({ field: z.string().max(40), reason: z.string().max(200) }).strict()).max(10),
  userRequestedSearch: z.boolean(),
}).strict();

export type IntentField = { field: keyof LoveSearchCriteria; provenance: 'explicit' | 'inference'; confidence: number };
export type IntentUncertainty = { field: string; reason: string };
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

export type IntentExtraction = {
  criteria: LoveSearchCriteria;
  /** Un élément par critère présent : jamais de champ annoncé sans valeur, ni de valeur sans champ. */
  fields: IntentField[];
  uncertainties: IntentUncertainty[];
  /** Indication pour la carte de proposition seulement : ne déclenche jamais de recherche. */
  userRequestedSearch: boolean;
  meta: IntentExtractionMeta;
};

const presentKeys = (criteria: LoveSearchCriteria) => (Object.keys(criteria) as Array<keyof LoveSearchCriteria>)
  .filter((k) => { const v = criteria[k]; return v !== undefined && !(Array.isArray(v) && v.length === 0); });

/** Aligne les champs déclarés sur les critères réellement présents ; confiance plafonnée si besoin. */
function reconcileFields(criteria: LoveSearchCriteria, declared: Array<{ field: string; provenance: 'explicit' | 'inference'; confidence: number }>, cap = 1): IntentField[] {
  const byField = new Map(declared.map((f) => [f.field, f]));
  return presentKeys(criteria).map((field) => {
    const d = byField.get(field);
    return { field, provenance: d?.provenance ?? 'inference', confidence: Math.min(d?.confidence ?? 0.5, cap) };
  });
}

export interface IntentExtractor {
  extract(input: { userTurns: string[]; locale: 'fr' }): Promise<IntentExtraction>;
}

const DETERMINISTIC = { provider: 'deterministic', model: 'rules' } as const;

export function createIntentExtractor(llm: StructuredLlm | null, timeoutMs: number): IntentExtractor {
  return {
    async extract({ userTurns }) {
      const turns = userTurns.slice(-MAX_USER_TURNS);
      const text = turns.join('\n');
      const fallback = (error?: LlmError['kind'], latencyMs = 0, source: { provider: string; model: string } = DETERMINISTIC): IntentExtraction => {
        const criteria = deterministicParse(text);
        return {
          criteria,
          // Les règles ne repèrent que des mots dits : provenance explicite, confiance plafonnée.
          fields: presentKeys(criteria).map((field) => ({ field, provenance: 'explicit' as const, confidence: DETERMINISTIC_CONFIDENCE })),
          uncertainties: [],
          userRequestedSearch: false,
          meta: { ...source, promptVersion: LOVE_INTENT_PROMPT_VERSION, schemaVersion: INTENT_SCHEMA_VERSION, latencyMs, degraded: Boolean(error), ...(error ? { error } : {}) },
        };
      };
      if (!llm) return fallback();

      const source = { provider: llm.provider, model: llm.model };
      const result = await llm.complete({ schemaName: 'love_intent', system: LOVE_INTENT_SYSTEM_PROMPT, user: text, timeoutMs });
      if (!result.ok) {
        aiRequestsTotal.inc({ ...source, outcome: result.error.kind });
        if (result.error.kind === 'refusal') {
          // Refus du modèle : aucun critère, la conversation repose une question neutre.
          return { criteria: {}, fields: [], uncertainties: [], userRequestedSearch: false, meta: { ...source, promptVersion: LOVE_INTENT_PROMPT_VERSION, schemaVersion: INTENT_SCHEMA_VERSION, latencyMs: result.latencyMs, degraded: true, error: 'refusal' } };
        }
        if (result.error.kind === 'invalid_output') aiInvalidOutputTotal.inc(source);
        return fallback(result.error.kind, result.latencyMs, source);
      }
      const meta = { ...source, promptVersion: LOVE_INTENT_PROMPT_VERSION, schemaVersion: INTENT_SCHEMA_VERSION, latencyMs: result.latencyMs, degraded: false };
      const enriched = intentExtractionSchema.safeParse(result.json);
      // Sortie v1 (critères à plat) encore acceptée : validée par le même schéma strict, champs en inférence.
      const flat = enriched.success ? null : criteriaSchema.safeParse(result.json);
      if (!enriched.success && !flat?.success) {
        aiRequestsTotal.inc({ ...source, outcome: 'invalid_output' });
        aiInvalidOutputTotal.inc(source);
        return fallback('invalid_output', result.latencyMs, source);
      }
      aiRequestsTotal.inc({ ...source, outcome: 'ok' });
      // Coût par tour, pour comparer les providers (aucun contenu journalisé).
      logger.info({ ...source, latencyMs: result.latencyMs, usage: result.usage ?? null, promptVersion: LOVE_INTENT_PROMPT_VERSION }, 'extraction d’intention');
      if (enriched.success) {
        const { criteria, fields, uncertainties, userRequestedSearch } = enriched.data;
        return { criteria, fields: reconcileFields(criteria, fields), uncertainties, userRequestedSearch, meta };
      }
      const criteria = flat!.data!;
      return { criteria, fields: reconcileFields(criteria, []), uncertainties: [], userRequestedSearch: false, meta };
    },
  };
}

/** Extracteur selon la configuration courante (relue à chaque appel). */
export function extractLoveIntent(input: { userTurns: string[]; locale: 'fr' }): Promise<IntentExtraction> {
  const config = resolveAiConfig();
  return createIntentExtractor(createStructuredLlm(config), config?.timeoutMs ?? 8000).extract(input);
}
