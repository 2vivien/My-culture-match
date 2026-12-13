/**
 * #348-c — Suite de contrat commune à tous les adaptateurs LLM, HTTP simulé.
 * Chaque adaptateur doit traduire les mêmes situations dans les mêmes résultats du port,
 * et l'extracteur doit retomber sur l'analyse déterministe dans tous les cas d'échec.
 */
import Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAnthropicLlm } from '../../../src/infrastructure/ai/anthropic';
import { createOpenAiCompatibleLlm } from '../../../src/infrastructure/ai/openai-compatible';
import type { StructuredLlm } from '../../../src/infrastructure/ai/structured-llm';
import { createIntentExtractor } from '../../../src/modules/agent/intent-extractor';

type Scenario =
  | { kind: 'json'; text: string }
  | { kind: 'refusal' }
  | { kind: 'status'; status: number }
  | { kind: 'hang' };

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Répondeur HTTP simulé : attend l'abandon (délai dépassé) ou répond selon le scénario. */
function fakeFetch(scenario: Scenario, body: (s: Extract<Scenario, { kind: 'json' | 'refusal' }>) => unknown) {
  return vi.fn(async (_url: unknown, init?: RequestInit) => {
    if (scenario.kind === 'hang') {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      });
    }
    if (scenario.kind === 'status') return json(scenario.status, { error: { type: 'error', message: 'x' } });
    return json(200, body(scenario));
  });
}

const ADAPTERS: Array<{ name: string; make: (scenario: Scenario) => StructuredLlm }> = [
  {
    name: 'openai_compatible',
    make: (scenario) => {
      vi.stubGlobal('fetch', fakeFetch(scenario, (s) => ({
        choices: [{ message: s.kind === 'refusal' ? { content: null, refusal: 'non' } : { content: s.text } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      })));
      return createOpenAiCompatibleLlm({ model: 'm', apiKey: 'k', baseUrl: 'https://llm.test/v1' });
    },
  },
  {
    name: 'anthropic',
    make: (scenario) => {
      const fetch = fakeFetch(scenario, (s) => ({
        id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-test',
        content: s.kind === 'refusal' ? [] : [{ type: 'text', text: s.text }],
        stop_reason: s.kind === 'refusal' ? 'refusal' : 'end_turn', stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 5 },
      }));
      const client = new Anthropic({ apiKey: 'k', baseURL: 'https://anthropic.test', fetch: fetch as unknown as typeof globalThis.fetch, maxRetries: 0 });
      return createAnthropicLlm({ model: 'claude-test', apiKey: 'k' }, client);
    },
  },
];

const req = { schemaName: 'love_intent', system: 's', user: 'une femme entre 25 et 35 ans', timeoutMs: 200 };

afterEach(() => { vi.unstubAllGlobals(); });

describe.each(ADAPTERS)('contrat de l’adaptateur $name', ({ make }) => {
  it('sortie valide : JSON brut et usage', async () => {
    const out = await make({ kind: 'json', text: '{"ageMin":30}' }).complete(req);
    expect(out).toMatchObject({ ok: true, json: { ageMin: 30 }, usage: { inputTokens: 10, outputTokens: 5 } });
  });
  it('bloc ```json``` : extrait', async () => {
    const out = await make({ kind: 'json', text: 'Voici :\n```json\n{"distanceKm":120}\n```' }).complete(req);
    expect(out).toMatchObject({ ok: true, json: { distanceKm: 120 } });
  });
  it('JSON cassé : invalid_output', async () => {
    const out = await make({ kind: 'json', text: '{"ageMin": ' }).complete(req);
    expect(out).toMatchObject({ ok: false, error: { kind: 'invalid_output' } });
  });
  it('champ supplémentaire : transmis tel quel, rejeté par l’extracteur', async () => {
    const llm = make({ kind: 'json', text: '{"genders":["female"],"candidateIds":["u1"]}' });
    expect(await llm.complete(req)).toMatchObject({ ok: true });
    const out = await createIntentExtractor(make({ kind: 'json', text: '{"genders":["female"],"candidateIds":["u1"]}' }), 200).extract({ userTurns: [req.user], locale: 'fr' });
    expect(out.meta).toMatchObject({ degraded: true, error: 'invalid_output' });
    expect(out.criteria).not.toHaveProperty('candidateIds');
  });
  it.each([429, 500])('HTTP %i : unavailable avec le statut', async (status) => {
    const out = await make({ kind: 'status', status }).complete(req);
    expect(out).toMatchObject({ ok: false, error: { kind: 'unavailable', status } });
  });
  it('délai dépassé : timeout', async () => {
    const out = await make({ kind: 'hang' }).complete({ ...req, timeoutMs: 50 });
    expect(out).toMatchObject({ ok: false, error: { kind: 'timeout' } });
  });
  it('refus : refusal, aucun critère côté extracteur', async () => {
    expect(await make({ kind: 'refusal' }).complete(req)).toMatchObject({ ok: false, error: { kind: 'refusal' } });
    const out = await createIntentExtractor(make({ kind: 'refusal' }), 200).extract({ userTurns: [req.user], locale: 'fr' });
    expect(out.criteria).toEqual({});
  });
});
