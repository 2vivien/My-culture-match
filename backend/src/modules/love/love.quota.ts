/**
 * Quotas Love — logique PURE, sans Redis ni env (spec §3/A2/A5).
 * 0 = illimité. `search` = ZSET glissant, `request`/`conversation_llm` = clé UTC journalière.
 */
import { randomUUID } from 'node:crypto';

export type LoveQuotaKind = 'search' | 'request' | 'conversation_llm';

export interface LoveQuotaState {
  limit: number;
  used: number;
  remaining: number | null;
  unlimited: boolean;
  exceeded: boolean;
}

export function utcDayStamp(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function secondsUntilMidnightUtc(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

/** `search` n'a pas de stamp : la fenêtre glissante est portée par les scores du ZSET. */
export function loveQuotaKey(kind: LoveQuotaKind, userId: string, now: Date = new Date()): string {
  if (kind === 'search') return `love:quota:search:${userId}`;
  return `love:quota:${kind}:${utcDayStamp(now)}:${userId}`;
}

/** Borne inférieure de la fenêtre glissante (ms epoch), exclue du ZSET. */
export function slidingWindowCutoff(now: Date, days: number): number {
  return now.getTime() - Math.max(1, Math.floor(days)) * 24 * 60 * 60 * 1000;
}

/** Membre unique du ZSET : timestamp + UUID (deux recherches dans la même ms restent distinctes). */
export function quotaMember(now: Date): string {
  return `${now.getTime()}-${randomUUID()}`;
}

export function evaluateQuota(used: number, limit: number): LoveQuotaState {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;
  const safeUsed = Math.max(0, Math.floor(used) || 0);
  if (safeLimit === 0) return { limit: 0, used: safeUsed, remaining: null, unlimited: true, exceeded: false };
  return { limit: safeLimit, used: Math.min(safeUsed, safeLimit), remaining: Math.max(0, safeLimit - safeUsed), unlimited: false, exceeded: safeUsed > safeLimit };
}

export function quotaExceededMessage(kind: LoveQuotaKind, limit: number): string {
  if (kind === 'search') {
    return `Tu as atteint ta limite de ${limit} recherche${limit > 1 ? 's' : ''} sur 7 jours glissants. Réessaie quand une recherche sort de la fenêtre.`;
  }
  if (kind === 'conversation_llm') {
    return `Tu as atteint ta limite quotidienne de ${limit} appel${limit > 1 ? 's' : ''} d'analyse conversationnelle. Le compteur repart à zéro à minuit (UTC), réessaie demain.`;
  }
  return `Tu as atteint ta limite quotidienne de ${limit} requête${limit > 1 ? 's' : ''} Love. Le compteur repart à zéro à minuit (UTC), réessaie demain.`;
}

export function quotaErrorCode(kind: LoveQuotaKind): string {
  if (kind === 'search') return 'LOVE_SEARCH_QUOTA';
  if (kind === 'conversation_llm') return 'LOVE_CONVERSATION_LLM_QUOTA';
  return 'LOVE_REQUEST_QUOTA';
}
