/**
 * #348 — Configuration du LLM, indépendante du provider.
 *
 * Variables : AI_PROVIDER (openai_compatible | anthropic | fake), AI_MODEL, AI_BASE_URL,
 * AI_API_KEY, AI_TIMEOUT_MS. Les anciennes LOVE_AI_* restent lues comme alias pendant une
 * release (avertissement au premier usage). Lue à l'appel : un changement de provider
 * ne touche à aucune donnée (le provider n'est qu'une métadonnée des signaux).
 */
import { z } from 'zod';
import { logger } from '../../middleware/logger';
import { createAnthropicLlm } from './anthropic';
import { createFakeLlm } from './fake';
import { createOpenAiCompatibleLlm } from './openai-compatible';
import type { StructuredLlm } from './structured-llm';

export const AI_PROVIDERS = ['openai_compatible', 'anthropic', 'fake'] as const;
export const DEFAULT_AI_TIMEOUT_MS = 8000;

const blank = (v: unknown) => (v === '' ? undefined : v);
export const aiEnvSchema = z.object({
  AI_PROVIDER: z.preprocess(blank, z.enum(AI_PROVIDERS).optional()),
  AI_MODEL: z.preprocess(blank, z.string().trim().min(1).optional()),
  AI_BASE_URL: z.preprocess(blank, z.string().url().optional()),
  AI_API_KEY: z.preprocess(blank, z.string().min(1).optional()),
  AI_TIMEOUT_MS: z.preprocess(blank, z.coerce.number().int().min(500).max(60_000).optional()),
});

export type AiConfig = {
  provider: (typeof AI_PROVIDERS)[number];
  model: string;
  apiKey?: string;
  baseUrl?: string;
  timeoutMs: number;
};

let aliasWarned = false;

/** Configuration effective, ou null si aucun LLM n'est configuré (analyse déterministe seule). */
export function resolveAiConfig(source: NodeJS.ProcessEnv = process.env): AiConfig | null {
  const parsed = aiEnvSchema.safeParse(source);
  const ai = parsed.success ? parsed.data : {};
  if (ai.AI_PROVIDER) {
    if (ai.AI_PROVIDER === 'fake') return { provider: 'fake', model: ai.AI_MODEL ?? 'fake-model', timeoutMs: ai.AI_TIMEOUT_MS ?? DEFAULT_AI_TIMEOUT_MS };
    if (!ai.AI_API_KEY || !ai.AI_MODEL) return null;
    return { provider: ai.AI_PROVIDER, model: ai.AI_MODEL, apiKey: ai.AI_API_KEY, baseUrl: ai.AI_BASE_URL, timeoutMs: ai.AI_TIMEOUT_MS ?? DEFAULT_AI_TIMEOUT_MS };
  }
  // Alias LOVE_AI_* (une release) : même sémantique qu'avant #348.
  if (source.LOVE_AI_ENABLED !== 'true' || !source.LOVE_AI_API_KEY || !source.LOVE_AI_MODEL) return null;
  if (!aliasWarned) {
    aliasWarned = true;
    logger.warn('LOVE_AI_* est obsolète : utiliser AI_PROVIDER, AI_MODEL, AI_BASE_URL, AI_API_KEY, AI_TIMEOUT_MS');
  }
  const timeout = Number(source.LOVE_AI_TIMEOUT_MS ?? DEFAULT_AI_TIMEOUT_MS);
  return {
    provider: 'openai_compatible', model: source.LOVE_AI_MODEL, apiKey: source.LOVE_AI_API_KEY,
    baseUrl: source.LOVE_AI_BASE_URL, timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_AI_TIMEOUT_MS,
  };
}

/** Adaptateur correspondant à la configuration ; null = pas de LLM. */
export function createStructuredLlm(config: AiConfig | null = resolveAiConfig()): StructuredLlm | null {
  if (!config) return null;
  switch (config.provider) {
    case 'fake': return createFakeLlm(undefined, config.model);
    case 'openai_compatible': return createOpenAiCompatibleLlm({ model: config.model, apiKey: config.apiKey!, baseUrl: config.baseUrl });
    case 'anthropic': return createAnthropicLlm({ model: config.model, apiKey: config.apiKey!, baseUrl: config.baseUrl });
  }
}
