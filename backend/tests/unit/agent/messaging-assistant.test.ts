import { describe, expect, it } from 'vitest';
import { createFakeLlm } from '../../../src/infrastructure/ai/fake';
import { createMessagingAssistant } from '../../../src/modules/agent/messaging-assistant';

describe('#349-d : assistant de messagerie (zone LLM)', () => {
  it('renvoie le texte validé et transmet la conversation à résumer', async () => {
    const seen: string[] = [];
    const llm = createFakeLlm((req) => { seen.push(req.user); return { ok: true, latencyMs: 1, json: { text: 'Bob propose samedi au marché.' } }; });
    const out = await createMessagingAssistant(llm, 1000).run({ action: 'summarize', draft: 'Résume', transcript: 'Bob : On se voit samedi au marché ?' });
    expect(out).toMatchObject({ ok: true, text: 'Bob propose samedi au marché.', promptVersion: 'messaging-assistant.v1' });
    expect(seen[0]).toContain('Bob : On se voit samedi');
  });

  it('sortie hors schéma ou sans modèle : échec, aucun texte inventé', async () => {
    const bad = createMessagingAssistant(createFakeLlm(() => ({ ok: true, latencyMs: 1, json: { text: 'x', profiles: ['u1'] } })), 1000);
    expect(await bad.run({ action: 'rephrase', draft: 'ok' })).toEqual({ ok: false, error: 'invalid_output' });
    expect(await createMessagingAssistant(null, 1000).run({ action: 'rephrase', draft: 'ok' })).toEqual({ ok: false, error: 'not_configured' });
  });
});
