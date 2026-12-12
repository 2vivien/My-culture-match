import { env } from '../../config/env';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import {
  evaluateQuota, loveQuotaKey, quotaErrorCode, quotaExceededMessage, quotaMember,
  secondsUntilMidnightUtc, slidingWindowCutoff, type LoveQuotaKind, type LoveQuotaState,
} from './love.quota';

export const loveQuotaLimit = (kind: LoveQuotaKind): number =>
  kind === 'search' ? env.LOVE_DAILY_SEARCH_LIMIT
    : kind === 'conversation_llm' ? env.LOVE_CONVERSATION_LLM_LIMIT
      : env.LOVE_DAILY_REQUEST_LIMIT;

/** Lecture seule du compteur du jour / de la fenêtre glissante. */
export async function getLoveQuota(kind: LoveQuotaKind, userId: string, now = new Date()): Promise<LoveQuotaState> {
  const limit = loveQuotaLimit(kind);
  if (limit === 0) return evaluateQuota(0, 0);
  const key = loveQuotaKey(kind, userId, now);
  const used = kind === 'search' ? Number(await redis.zcard(key)) : Number(await redis.get(key)) || 0;
  return evaluateQuota(used, limit);
}

/**
 * Consomme une unité. `search` = ZSET glissant (3/7 j), les autres = INCR journalier UTC.
 * 0 = illimité : aucun accès Redis. 429 avec un code distinct par kind (A5).
 */
export async function consumeLoveQuota(kind: LoveQuotaKind, userId: string, now = new Date()): Promise<LoveQuotaState> {
  const limit = loveQuotaLimit(kind);
  if (limit === 0) return evaluateQuota(0, 0);
  const key = loveQuotaKey(kind, userId, now);
  let used: number;
  if (kind === 'search') {
    const cutoff = slidingWindowCutoff(now, env.LOVE_SEARCH_WINDOW_DAYS);
    await redis.zremrangebyscore(key, '-inf', cutoff);
    await redis.zadd(key, now.getTime(), quotaMember(now));
    await redis.expire(key, env.LOVE_SEARCH_WINDOW_DAYS * 86400 + 60);
    used = await redis.zcard(key);
  } else {
    used = await redis.incr(key);
    if (used === 1) await redis.expire(key, secondsUntilMidnightUtc(now));
  }
  const state = evaluateQuota(used, limit);
  if (state.exceeded) throw AppError.tooMany(quotaExceededMessage(kind, limit), quotaErrorCode(kind));
  return state;
}

/**
 * #347 : quota journalier (request, conversation_llm) remboursable. Une transaction annulée
 * ne doit pas coûter de demande : `refund` rend l'unité prise par l'incrément.
 */
export async function consumeLoveDailyQuotaRefundable(
  kind: Exclude<LoveQuotaKind, 'search'>, userId: string, now = new Date(),
): Promise<{ state: LoveQuotaState; refund: () => Promise<void> }> {
  const limit = loveQuotaLimit(kind);
  if (limit === 0) return { state: evaluateQuota(0, 0), refund: async () => undefined };
  const key = loveQuotaKey(kind, userId, now);
  const used = await redis.incr(key);
  if (used === 1) await redis.expire(key, secondsUntilMidnightUtc(now));
  const state = evaluateQuota(used, limit);
  // Même règle que consumeLoveQuota : la tentative refusée reste comptée.
  if (state.exceeded) throw AppError.tooMany(quotaExceededMessage(kind, limit), quotaErrorCode(kind));
  let refunded = false;
  const refund = async () => { if (refunded) return; refunded = true; await redis.decr(key); };
  return { state, refund };
}

/**
 * #345 : consommation du quota search remboursable. Si le moteur est en panne, l'utilisateur
 * n'a reçu aucune sélection : l'unité consommée est rendue (retrait du membre exact du ZSET).
 */
export async function consumeLoveSearchQuotaRefundable(
  userId: string, now = new Date(),
): Promise<{ state: LoveQuotaState; refund: () => Promise<void> }> {
  const limit = loveQuotaLimit('search');
  if (limit === 0) return { state: evaluateQuota(0, 0), refund: async () => undefined };
  const key = loveQuotaKey('search', userId, now);
  const member = quotaMember(now);
  const cutoff = slidingWindowCutoff(now, env.LOVE_SEARCH_WINDOW_DAYS);
  await redis.zremrangebyscore(key, '-inf', cutoff);
  await redis.zadd(key, now.getTime(), member);
  await redis.expire(key, env.LOVE_SEARCH_WINDOW_DAYS * 86400 + 60);
  const state = evaluateQuota(await redis.zcard(key), limit);
  const refund = async () => { await redis.zrem(key, member); };
  if (state.exceeded) {
    // Comportement identique à consumeLoveQuota : la tentative refusée reste comptée.
    throw AppError.tooMany(quotaExceededMessage('search', limit), quotaErrorCode('search'));
  }
  return { state, refund };
}
