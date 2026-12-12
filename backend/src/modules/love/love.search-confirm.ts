/**
 * #345 — Déclenchement explicite du moteur Love.
 *
 * Un tour de conversation ne lance jamais le moteur : il émet au mieux une proposition signée
 * (critères validés + jeton HMAC lié à l'utilisateur, au hash des critères et à une échéance).
 * Seule l'action explicite de l'utilisateur (POST /love/searches) transforme cette proposition
 * en appel moteur. Le jeton est à usage unique ; les critères ne peuvent pas être modifiés
 * entre la proposition et le clic. Jusqu'à #346, le jeton est sans état (aucune table) ;
 * #346 le remplacera par un snapshot `proposed` persisté.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { validateCriteria, type LoveSearchCriteria } from './love.ai';
import { assertLoveAdultUser } from './love.admissibility';
import { getLoveProfileAnswers } from './love.profile.service';
import { consumeLoveSearchQuotaRefundable, getLoveQuota } from './love.quota.service';
import { LOVE_ENGINE_UNAVAILABLE, searchLoveWithCriteria, type LoveEngineInfo } from './love.service';
import { preferencesFollowUp, replyForOutcome } from './love.conversation.shared';
import type { LoveSearchResult } from './love.types';

export const SEARCH_CONFIRMATION_TTL_MS = 15 * 60 * 1000;
const TOKEN_VERSION = 1;

export type LoveSearchConfirmation = { token: string; criteriaHash: string; expiresAt: string };

export type LoveSearchOutcome = {
  kind: 'results' | 'empty';
  reply: string;
  criteria: LoveSearchCriteria;
  results: LoveSearchResult[];
  engine: LoveEngineInfo;
  remainingSearches: number;
  followUp?: string;
};

/** JSON canonique : clés triées récursivement, valeurs `undefined` omises. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function criteriaHash(criteria: LoveSearchCriteria): string {
  return createHash('sha256').update(canonicalJson(criteria)).digest('hex');
}

/** Clé dérivée et séparée par domaine : le secret d'auth n'est jamais utilisé tel quel. */
function signingKey(): Buffer {
  return createHash('sha256').update(`love-search-confirmation:v${TOKEN_VERSION}:${env.BETTER_AUTH_SECRET}`).digest();
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString('base64url');
const sign = (payload: string) => createHmac('sha256', signingKey()).update(payload).digest();

export function issueSearchConfirmation(userId: string, criteria: LoveSearchCriteria, now = new Date()): LoveSearchConfirmation {
  const hash = criteriaHash(criteria);
  const exp = now.getTime() + SEARCH_CONFIRMATION_TTL_MS;
  const payload = b64url(JSON.stringify({ v: TOKEN_VERSION, u: userId, h: hash, exp }));
  return { token: `${payload}.${b64url(sign(payload))}`, criteriaHash: hash, expiresAt: new Date(exp).toISOString() };
}

const invalid = () => AppError.forbidden('Cette proposition de recherche n’est plus valide. Relance la conversation pour en obtenir une nouvelle.', 'LOVE_SEARCH_CONFIRMATION_INVALID');

/** Vérifie signature, utilisateur, critères et échéance. Ne révèle pas lequel a échoué. */
export function verifySearchConfirmation(userId: string, criteria: LoveSearchCriteria, token: string, now = new Date()): void {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) throw invalid();
  const expected = sign(payload);
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw invalid();
  let claims: { v?: number; u?: string; h?: string; exp?: number };
  try { claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { throw invalid(); }
  if (claims.v !== TOKEN_VERSION || claims.u !== userId || claims.h !== criteriaHash(criteria)) throw invalid();
  if (typeof claims.exp !== 'number' || claims.exp <= now.getTime()) {
    throw AppError.forbidden('Cette proposition de recherche a expiré. Confirme à nouveau tes critères.', 'LOVE_SEARCH_CONFIRMATION_EXPIRED');
  }
}

const usedKey = (token: string) => `love:search-confirm:used:${createHash('sha256').update(token).digest('hex')}`;

/**
 * Seule voie de l'agent vers le moteur : action explicite de l'utilisateur, jeton vérifié,
 * usage unique, quota search consommé ici (et rendu si le moteur est en panne).
 */
export async function runConfirmedLoveSearch(userId: string, input: { criteria: unknown; confirmationToken: string }): Promise<LoveSearchOutcome> {
  await assertLoveAdultUser(userId);
  let criteria: LoveSearchCriteria;
  try {
    criteria = validateCriteria(input.criteria as LoveSearchCriteria);
  } catch {
    throw AppError.badRequest('Critères de recherche invalides', 'LOVE_CRITERIA_INVALID');
  }
  verifySearchConfirmation(userId, criteria, input.confirmationToken);
  const firstUse = await redis.set(usedKey(input.confirmationToken), '1', 'PX', SEARCH_CONFIRMATION_TTL_MS, 'NX');
  if (!firstUse) throw AppError.conflict('Cette recherche a déjà été lancée.', 'LOVE_SEARCH_ALREADY_RUN');

  // Le chemin legacy (flag off) facture déjà le quota search à chaque tour : pas de double débit.
  const quota = env.LOVE_RANKER_V2 === 'off' ? null : await consumeLoveSearchQuotaRefundable(userId).catch(async (error: unknown) => {
    await redis.del(usedKey(input.confirmationToken));
    throw error;
  });
  let result: Awaited<ReturnType<typeof searchLoveWithCriteria>>;
  try {
    result = await searchLoveWithCriteria(userId, criteria, { skipQuota: true });
  } catch (error) {
    if (error instanceof AppError && error.code === LOVE_ENGINE_UNAVAILABLE) {
      await quota?.refund();
      // Le jeton redevient utilisable : l'utilisateur peut réessayer sans nouvelle proposition.
      await redis.del(usedKey(input.confirmationToken));
    }
    throw error;
  }
  const returnedCriteria: LoveSearchCriteria = {
    ...criteria, ...result.criteria,
    ...(criteria.distanceKm !== undefined ? { distanceKm: criteria.distanceKm } : {}),
    ...(criteria.relationshipGoal !== undefined ? { relationshipGoal: criteria.relationshipGoal } : {}),
    ...(criteria.communication !== undefined ? { communication: criteria.communication } : {}),
    ...(criteria.conflictStyle !== undefined ? { conflictStyle: criteria.conflictStyle } : {}),
  };
  const count = result.results.length;
  const remaining = quota ? quota.state.remaining : (await getLoveQuota('search', userId)).remaining;
  const profile = count > 0 ? await getLoveProfileAnswers(userId) : null;
  return {
    kind: count > 0 ? 'results' : 'empty',
    reply: replyForOutcome(count),
    criteria: returnedCriteria,
    results: result.results,
    engine: result.engine,
    remainingSearches: remaining ?? -1,
    followUp: count > 0 ? preferencesFollowUp(Boolean(criteria.communication ?? profile?.communication)) : undefined,
  };
}
