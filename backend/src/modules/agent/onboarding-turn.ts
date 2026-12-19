/**
 * #349-b — Tour de l'onboarding assisté. L'agent pose des questions et propose des valeurs
 * (signaux `unconfirmed`) ; il n'écrit jamais dans `users`. Seule la route d'onboarding, appelée
 * par l'action de l'utilisateur, enregistre le profil et solde les propositions.
 */
import { appendAgentMessage, listPendingSignals, recentUserTurns, recordAgentSignals } from './agent.repository';
import { consumeAgentQuota } from './agent.quota';
import { beginAgentTurn, withTurnLock, type AgentTurnInput } from './agent.turn';
import { extractOnboardingProposals, ONBOARDING_FIELDS, type OnboardingField } from './onboarding-extractor';

export type OnboardingProposal = { signalId: string; field: OnboardingField; value: unknown; provenance: string; confidence: number };
export type OnboardingTurnResult = { conversationId: string; reply: string; proposals: OnboardingProposal[]; missing: OnboardingField[] };

const QUESTIONS: Record<OnboardingField, string> = {
  intention: 'Qu’est-ce que tu viens chercher ici : des rencontres, des amitiés, du réseau, un mariage ?',
  languages: 'Quelles langues parles-tu ?',
  rootsCountry: 'De quel pays viennent tes racines ?',
  gender: 'Comment veux-tu que ton genre apparaisse sur ton profil ? Tu peux aussi préférer ne pas le dire.',
};

export const ONBOARDING_DONE_REPLY = 'J’ai prérempli ce que tu m’as dit. Vérifie chaque valeur dans le formulaire : rien n’est enregistré tant que tu ne valides pas.';

export const toProposal = (s: { id: string; feature: string; value: unknown; provenance: string; confidence: string }): OnboardingProposal =>
  ({ signalId: s.id, field: s.feature as OnboardingField, value: s.value, provenance: s.provenance, confidence: Number(s.confidence) });

export function runOnboardingTurn(userId: string, input: AgentTurnInput): Promise<OnboardingTurnResult> {
  return withTurnLock(userId, 'onboarding', input.clientMessageId, () => runTurn(userId, input));
}

async function runTurn(userId: string, input: AgentTurnInput): Promise<OnboardingTurnResult> {
  const { conversationId, message } = await beginAgentTurn(userId, 'onboarding', input);
  // Après l'ouverture du tour : un rejeu déjà répondu (409) ne coûte rien.
  const refund = await consumeAgentQuota('onboarding', userId);
  const turns = await recentUserTurns(userId, conversationId, 12);
  const extraction = await extractOnboardingProposals(turns);
  // Aucun modèle configuré : règles seules, aucun appel facturé, l'unité est rendue.
  if (extraction.meta.provider === 'deterministic') await refund();
  const spoken = input.channel === 'audio_transcript';
  await recordAgentSignals(userId, conversationId, message.id, extraction.fields.map((f) => ({
    feature: f.field, value: extraction.proposals[f.field], confidence: f.confidence,
    provenance: f.provenance === 'explicit' && spoken ? 'transcript' : f.provenance,
  })), {
    provider: extraction.meta.provider, model: extraction.meta.model, promptVersion: extraction.meta.promptVersion,
    ...(extraction.meta.degraded ? { degraded: true } : {}),
  }, extraction.meta.schemaVersion);

  const proposals = (await listPendingSignals(userId, 'onboarding'))
    .filter((s) => (ONBOARDING_FIELDS as readonly string[]).includes(s.feature)).map(toProposal);
  const known = new Set(proposals.map((p) => p.field));
  // Une seule question à la fois, dans l'ordre lu par l'utilisateur :
  // l'origine (déjà posée dans l'accueil), puis langues, intention, genre en dernier (jamais déduit).
  const missing = (['rootsCountry', 'languages', 'intention', 'gender'] as const).filter((f) => !known.has(f));
  const reply = missing.length > 0 ? QUESTIONS[missing[0]!] : ONBOARDING_DONE_REPLY;
  await appendAgentMessage(userId, conversationId, { role: 'assistant', content: reply });
  return { conversationId, reply, proposals, missing };
}
