/** Opérateurs bornés et déterministes — aucun accès DB/Redis, aucune valeur non finie ne sort. */
const STOP = new Set(['le', 'la', 'les', 'de', 'des', 'du', 'un', 'une', 'et', 'en', 'au', 'aux']);

export const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** ln(1+x)/ln(1+K), plafonné à 1 — neutralise les volumes extrêmes. */
export function logcap(v: number, cap: number): number {
  if (cap <= 0 || !Number.isFinite(v)) return 0;
  return clamp01(Math.log1p(Math.max(0, v)) / Math.log1p(cap));
}

/** Jaccard d'ensembles ; 0,5 si les deux sont vides (dimension absente = neutre). */
export function jaccard(a: readonly string[], b: readonly string[]): number {
  const A = new Set(a); const B = new Set(b);
  if (A.size === 0 && B.size === 0) return 0.5;
  const inter = [...A].filter((x) => B.has(x)).length;
  return clamp01(inter / new Set([...A, ...B]).size);
}

/** Jaccard pondéré : Σ min / Σ max ; 0,5 si aucun poids. */
export function weightedJaccard(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): number {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let num = 0; let den = 0;
  for (const k of keys) { const x = Math.max(0, a[k] ?? 0); const y = Math.max(0, b[k] ?? 0); num += Math.min(x, y); den += Math.max(x, y); }
  return den > 0 ? clamp01(num / den) : 0.5;
}

/** 1 - exp(-k·n), n plafonné à 10. */
export const saturation = (n: number, k: number): number => 1 - Math.exp(-k * Math.min(10, Math.max(0, n)));

/** Décroissance exponentielle de τ jours. */
export const decay = (days: number, tau: number): number => tau <= 0 ? 0 : Math.exp(-Math.max(0, days) / tau);

/** Rétrécissement bayésien : (k·prior + n·p)/(k+n). */
export function bayes(p: number, n: number, prior = 0.5, k = 10): number {
  if (!Number.isFinite(p) || !Number.isFinite(n)) return prior;
  return clamp01((k * prior + Math.max(0, n) * clamp01(p)) / (k + Math.max(0, n)));
}

/** Tokens minuscules, sans diacritiques, sans mots vides ni tokens de ≤1 caractère. */
export function normTokens(s: string | null | undefined): string[] {
  const flat = (s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return flat.split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !STOP.has(t));
}

/** Code pays normalisé, accepté seulement s'il est dans la liste blanche. */
export function countryCode(v: string | null | undefined, allowed: readonly string[]): string | null {
  const c = (v ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) && allowed.includes(c) ? c : null;
}
