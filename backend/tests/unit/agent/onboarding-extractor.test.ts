import { describe, expect, it } from 'vitest';
import { createFakeLlm } from '../../../src/infrastructure/ai/fake';
import { createOnboardingExtractor, deterministicOnboardingParse } from '../../../src/modules/agent/onboarding-extractor';

describe('#349-b : extraction des propositions d’onboarding', () => {
  it('règles : seulement ce que la personne dit d’elle-même', () => {
    expect(deterministicOnboardingParse('Je suis une femme, je parle français et wolof, je viens du Sénégal')).toEqual({
      gender: 'female', languages: ['Français', 'Wolof'], rootsCountry: 'Sénégal',
    });
    expect(deterministicOnboardingParse('je veux me marier')).toEqual({ intention: 'marriage' });
    // Un prénom ou une langue citée sans « je parle » ne suffit pas.
    expect(deterministicOnboardingParse('Je m’appelle Fatou, j’aime le wolof')).toEqual({});
  });

  it('sortie de modèle validée ; une valeur hors vocabulaire retombe sur les règles', async () => {
    const ok = createOnboardingExtractor(createFakeLlm(() => ({ ok: true, latencyMs: 1, json: { proposals: { intention: 'friendship' }, fields: [{ field: 'intention', provenance: 'inference', confidence: 0.7 }] } })), 1000);
    expect(await ok.extract(['des amis'])).toMatchObject({ proposals: { intention: 'friendship' }, fields: [{ field: 'intention', provenance: 'inference', confidence: 0.7 }], meta: { degraded: false } });
    const bad = createOnboardingExtractor(createFakeLlm(() => ({ ok: true, latencyMs: 1, json: { proposals: { gender: 'robot' }, fields: [] } })), 1000);
    expect(await bad.extract(['je suis un homme'])).toMatchObject({ proposals: { gender: 'male' }, meta: { degraded: true, error: 'invalid_output' } });
  });
});
