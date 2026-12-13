/**
 * Revue #345–350 (m1) — Quotas journaliers des surfaces de l'agent qui appellent un fournisseur
 * payant (LLM, synthèse vocale). Compteur Redis par utilisateur et par jour UTC ; 0 = illimité.
 * L'unité est prise avant l'appel et rendue si le fournisseur n'a rien produit.
 */
import { env } from '../../config/env';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';

export type AgentQuotaKind = 'onboarding' | 'messaging' | 'tts';

const LIMITS: Record<AgentQuotaKind, () => number> = {
  onboarding: () => env.AGENT_ONBOARDING_DAILY_LIMIT,
  messaging: () => env.AGENT_MESSAGING_DAILY_LIMIT,
  tts: () => env.AGENT_TTS_DAILY_LIMIT,
};

const MESSAGES: Record<AgentQuotaKind, string> = {
  onboarding: 'Limite de messages à l’assistant d’inscription atteinte pour aujourd’hui : tu peux remplir le formulaire directement.',
  messaging: 'Limite de l’assistant de messagerie atteinte pour aujourd’hui.',
  tts: 'Limite de lectures à voix haute atteinte pour aujourd’hui.',
};

export const agentQuotaKey = (kind: AgentQuotaKind, userId: string, now: Date) => `agent:quota:${kind}:${userId}:${now.toISOString().slice(0, 10)}`;

/** Consomme une unité ; renvoie la fonction qui la rend (idempotente). 429 au-delà de la limite. */
export async function consumeAgentQuota(kind: AgentQuotaKind, userId: string, now = new Date()): Promise<() => Promise<void>> {
  const limit = LIMITS[kind]();
  if (limit === 0) return async () => undefined;
  const key = agentQuotaKey(kind, userId, now);
  const used = await redis.incr(key);
  if (used === 1) await redis.expire(key, 86_400 + 60);
  if (used > limit) {
    await redis.decr(key);
    throw new AppError(429, `AGENT_${kind.toUpperCase()}_QUOTA_EXCEEDED`, MESSAGES[kind]);
  }
  let refunded = false;
  return async () => { if (refunded) return; refunded = true; await redis.decr(key); };
}
