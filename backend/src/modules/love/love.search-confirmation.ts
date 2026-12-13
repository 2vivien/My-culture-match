/**
 * Empreinte canonique des critères d'une proposition de recherche Love (#345, #346).
 * Module pur : aucune dépendance vers le moteur, les snapshots ou la base.
 */
import { createHash } from 'node:crypto';
import type { LoveSearchCriteria } from './love.ai';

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
