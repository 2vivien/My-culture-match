import { NEARBY_RADIUS_KM } from '../location/location.nearby.filter';
import { K_SATURATION, POP_CAP, SATURATION_CAP, TAU_GEO } from './follow-suggestion.constants';
import { ABSENT, isAbsent, type Term } from './follow-suggestion.types';

/** NFK → minuscules, accents retirés : même normalisation que match-score.ts / explore.service.ts. */
export function normalizeToken(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function tokenSet(values: readonly string[] | null | undefined): Set<string> {
  return new Set((values ?? []).map(normalizeToken).filter(Boolean));
}

export function clamp01(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/** Jaccard symétrique ; 0 si un ensemble est vide (le caller décide d'exclure la dimension). */
export function jaccard(a: readonly string[] | null | undefined, b: readonly string[] | null | undefined): number {
  const left = tokenSet(a);
  const right = tokenSet(b);
  let intersection = 0;
  for (const item of left) if (right.has(item)) intersection += 1;
  const union = left.size + right.size - intersection;
  return union === 0 ? 0 : clamp01(intersection / union);
}

/** Jaccard absent si l'un des deux profils n'a pas renseigné la dimension. */
export function jaccardTerm(a: readonly string[] | null | undefined, b: readonly string[] | null | undefined): Term {
  return tokenSet(a).size === 0 || tokenSet(b).size === 0 ? ABSENT : jaccard(a, b);
}

/** Comparaison de champs libres (diaspora, préférence, quiz) : absent si l'un manque. */
export function singletonTerm(a: string | null | undefined, b: string | null | undefined): Term {
  if (!a?.trim() || !b?.trim()) return ABSENT;
  return normalizeToken(a) === normalizeToken(b) ? 1 : 0;
}

export function saturation(count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 0;
  return clamp01(1 - Math.exp(-K_SATURATION * Math.min(count, SATURATION_CAP)));
}

export function logPopularity(count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 0;
  return clamp01(Math.log1p(count) / Math.log1p(POP_CAP));
}

export function geoAffinity(distanceKm: number | null): Term {
  if (distanceKm === null || !Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > NEARBY_RADIUS_KM) return ABSENT;
  return clamp01(Math.exp(-distanceKm / TAU_GEO));
}

/** Moyenne pondérée : les termes absents ne comptent ni au numérateur ni au dénominateur. */
export function weightedMean(terms: readonly { weight: number; value: Term }[]): Term {
  let numerator = 0;
  let denominator = 0;
  for (const term of terms) {
    if (isAbsent(term.value) || !Number.isFinite(term.value) || !Number.isFinite(term.weight) || term.weight <= 0) continue;
    numerator += term.weight * term.value;
    denominator += term.weight;
  }
  return denominator === 0 ? ABSENT : clamp01(numerator / denominator);
}

/** Exploration déterministe (jamais Math.random) : FNV-1a bornée dans [0, 1). */
export function hashScore(seed: string, value: string): number {
  let hash = 2166136261;
  for (const char of `${seed}:${value}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}
