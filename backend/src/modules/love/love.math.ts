/** Helpers numériques purs : finitude, bornes, ensembles, géodésie. */
import { R_EARTH } from './love.config';

export function safe01(value: number): number | null {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null;
}

export function jaccard(a: readonly string[], b: readonly string[]): number | null {
  const A = new Set(a);
  const B = new Set(b);
  const union = new Set([...A, ...B]);
  if (union.size === 0) return null;
  let shared = 0;
  for (const v of A) if (B.has(v)) shared += 1;
  return safe01(shared / union.size);
}

/** Couverture asymétrique : part des exigences de A présentes chez B. */
export function coverage(a: readonly string[], b: readonly string[]): number | null {
  const A = new Set(a);
  if (A.size === 0) return null;
  const B = new Set(b);
  let shared = 0;
  for (const v of A) if (B.has(v)) shared += 1;
  return safe01(shared / A.size);
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number | null {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const dPhi = phi2 - phi1;
  const dLambda = (lon2 - lon1) * Math.PI / 180;
  const sin = Math.sin(dPhi / 2);
  const h = sin * sin + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  return Number.isFinite(h)
    ? 2 * R_EARTH * Math.atan2(Math.sqrt(Math.max(0, h)), Math.sqrt(Math.max(0, 1 - h)))
    : null;
}
