/** #348 — Résolution de la configuration LLM : AI_* d'abord, alias LOVE_AI_* ensuite. */
import { describe, expect, it } from 'vitest';
import { createStructuredLlm, resolveAiConfig } from '../../../src/infrastructure/ai/config';

describe('resolveAiConfig', () => {
  it('aucune variable : pas de LLM', () => {
    expect(resolveAiConfig({})).toBeNull();
  });
  it('AI_* : provider, modèle, clé et délai', () => {
    expect(resolveAiConfig({ AI_PROVIDER: 'openai_compatible', AI_MODEL: 'm', AI_API_KEY: 'k', AI_TIMEOUT_MS: '3000' }))
      .toEqual({ provider: 'openai_compatible', model: 'm', apiKey: 'k', baseUrl: undefined, timeoutMs: 3000 });
  });
  it('AI_* incomplet : pas de LLM plutôt qu’un appel sans clé', () => {
    expect(resolveAiConfig({ AI_PROVIDER: 'openai_compatible', AI_MODEL: 'm', AI_API_KEY: '' })).toBeNull();
  });
  it('alias LOVE_AI_* lu si AI_PROVIDER est absent', () => {
    expect(resolveAiConfig({ LOVE_AI_ENABLED: 'true', LOVE_AI_API_KEY: 'k', LOVE_AI_MODEL: 'm', LOVE_AI_BASE_URL: 'https://x.test/v1' }))
      .toMatchObject({ provider: 'openai_compatible', model: 'm', apiKey: 'k', baseUrl: 'https://x.test/v1', timeoutMs: 8000 });
    expect(resolveAiConfig({ LOVE_AI_ENABLED: 'false', LOVE_AI_API_KEY: 'k', LOVE_AI_MODEL: 'm' })).toBeNull();
  });
  it('AI_PROVIDER prime sur les alias', () => {
    expect(resolveAiConfig({ AI_PROVIDER: 'fake', LOVE_AI_ENABLED: 'true', LOVE_AI_API_KEY: 'k', LOVE_AI_MODEL: 'm' })).toMatchObject({ provider: 'fake' });
  });
  it('fabrique l’adaptateur correspondant', () => {
    expect(createStructuredLlm({ provider: 'fake', model: 'f', timeoutMs: 1 })?.provider).toBe('fake');
    expect(createStructuredLlm({ provider: 'openai_compatible', model: 'm', apiKey: 'k', timeoutMs: 1 })?.provider).toBe('openai_compatible');
  });
});
