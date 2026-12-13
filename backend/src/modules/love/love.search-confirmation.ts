/**
 * #345 — Jeton de confirmation d'une proposition de recherche Love.
 *
 * Module pur, sans aucune dépendance vers le moteur : la conversation (zone LLM) l'importe pour
 * émettre une proposition ; seule la route POST /love/searches (love.search-confirm.ts) le
 * vérifie puis appelle le moteur. Le test d'architecture love.architecture.test.ts garantit
 * qu'aucun module de la zone LLM n'atteint le moteur, même indirectement.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env';
import { AppError } from '../../shared/utils/AppError';
import type { LoveSearchCriteria } from './love.ai';

export const SEARCH_CONFIRMATION_TTL_MS = 15 * 60 * 1000;
const TOKEN_VERSION = 1;

export type LoveSearchConfirmation = { token: string; criteriaHash: string; expiresAt: string };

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
