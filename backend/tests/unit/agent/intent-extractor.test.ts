/** #348 — Extracteur d'intention : validation après chaque provider, repli déterministe, minimisation. */
import { describe, expect, it, vi } from 'vitest';
import { createIntentExtractor, MAX_USER_TURNS } from '../../../src/modules/agent/intent-extractor';
import { createFakeLlm } from '../../../src/infrastructure/ai/fake';
import { deterministicParse } from '../../../src/modules/love/love.criteria';
import type { StructuredLlmResult } from '../../../src/infrastructure/ai/structured-llm';

const turns = ['une femme entre 25 et 35 ans', 'relation sérieuse'];
const extractWith = (result: StructuredLlmResult) => createIntentExtractor(createFakeLlm(() => result), 1000).extract({ userTurns: turns, locale: 'fr' });
const expectedFallback = deterministicParse(turns.join('\n'));

describe('IntentExtractor', () => {
  it('sans LLM : analyse déterministe, non dégradée', async () => {
    const out = await createIntentExtractor(null, 1000).extract({ userTurns: turns, locale: 'fr' });
    expect(out.criteria).toEqual(expectedFallback);
    expect(out.meta).toMatchObject({ provider: 'deterministic', degraded: false, promptVersion: 'love-intent.v1', schemaVersion: 1 });
  });

  it('sortie valide : critères du modèle, provider et modèle en métadonnées', async () => {
    const out = await extractWith({ ok: true, json: { ageMin: 30, genders: ['male'] }, latencyMs: 12 });
    expect(out.criteria).toEqual({ ageMin: 30, genders: ['male'] });
    expect(out.meta).toMatchObject({ provider: 'fake', model: 'fake-model', degraded: false, latencyMs: 12 });
  });

  it.each<[string, StructuredLlmResult]>([
    ['un champ supplémentaire (candidateIds)', { ok: true, json: { genders: ['female'], candidateIds: ['u1'] }, latencyMs: 1 }],
    ['un âge hors bornes', { ok: true, json: { ageMin: 5 }, latencyMs: 1 }],
    ['un JSON cassé', { ok: false, error: { kind: 'invalid_output', detail: 'x' }, latencyMs: 1 }],
    ['un délai dépassé', { ok: false, error: { kind: 'timeout' }, latencyMs: 1000 }],
    ['un 429', { ok: false, error: { kind: 'unavailable', status: 429 }, latencyMs: 1 }],
    ['un 500', { ok: false, error: { kind: 'unavailable', status: 500 }, latencyMs: 1 }],
    ['un refus', { ok: false, error: { kind: 'refusal' }, latencyMs: 1 }],
  ])('%s : repli déterministe marqué dégradé', async (_label, result) => {
    const out = await extractWith(result);
    expect(out.criteria).toEqual(expectedFallback);
    expect(out.meta.degraded).toBe(true);
    expect(out.meta.provider).toBe('fake');
  });

  it("n'envoie que les tours de l'utilisateur, 12 au plus", async () => {
    const seen = vi.fn((_req: { system: string; user: string }) => ({ ok: true as const, json: {}, latencyMs: 0 }));
    const many = Array.from({ length: 20 }, (_, i) => `tour ${i}`);
    await createIntentExtractor(createFakeLlm(seen), 1000).extract({ userTurns: many, locale: 'fr' });
    const req = seen.mock.calls[0]![0];
    expect(req.user.split('\n')).toEqual(many.slice(-MAX_USER_TURNS));
  });

  it('propriété : quelle que soit la sortie brute, le résultat respecte le schéma ou vient du repli', async () => {
    const values: unknown[] = [null, 1, 'x', [], {}, { ageMin: 17 }, { ageMax: 101 }, { genders: ['autre'] }, { keywords: ['a'] },
      { relationshipGoal: 'serious', score: 99 }, { distanceKm: 0 }, { countries: ['Bénin'] }, { ageMin: 40, ageMax: 30 }];
    for (let i = 0; i < 200; i += 1) {
      const raw = values[i % values.length] ?? Math.random();
      const out = await extractWith({ ok: true, json: raw, latencyMs: 0 });
      const { criteriaSchema } = await import('../../../src/modules/love/love.criteria');
      const valid = criteriaSchema.safeParse(out.criteria).success;
      expect(valid && (out.meta.degraded ? JSON.stringify(out.criteria) === JSON.stringify(expectedFallback) : true)).toBe(true);
    }
  });
});
