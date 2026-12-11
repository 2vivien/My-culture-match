/** Composantes intrinsèques pures (spec §3.3). Toute sortie est finie et dans [0,1]. */
import {
  CULTURAL_TAGS, GOAL_CROSS, GOAL_INTERCULTURAL, GOAL_OPEN, GOAL_SAME,
  LANG_NO_SHARE, W_HARD,
} from './love.config';
import { declaredContextScore } from './love.declared-context';
import { haversineKm, jaccard, safe01 } from './love.math';
import type { Components, Goal, LoveFeatures } from './love.types';

export function goalMatrix(a: Goal | null, b: Goal | null, interculturalA: boolean, interculturalB: boolean): number | null {
  if (!a || !b) return null;
  const base = a === b ? GOAL_SAME : (a === 'open' || b === 'open' ? GOAL_OPEN : GOAL_CROSS);
  return safe01(base + (interculturalA && interculturalB ? GOAL_INTERCULTURAL : 0));
}

/**
 * Composante objectifs (#334) : le rythme (Q2, matrice historique inchangée) et le contexte
 * déclaré (Q1, Jaccard des `goals`) sont deux lectures indépendantes de l'objectif ; la
 * composante retient la plus favorable des deux, sans nouveau poids. `null` seulement si
 * les deux lectures sont absentes — aucun nouveau paramètre (§4/§10 inchangés).
 */
export function goalsScore(a: LoveFeatures, b: LoveFeatures): number | null {
  const pace = goalMatrix(a.goal, b.goal, a.intercultural, b.intercultural);
  const ctx = jaccard(a.goals ?? [], b.goals ?? []);
  if (pace === null && ctx === null) return null;
  if (pace === null) return ctx;
  if (ctx === null) return pace;
  return safe01(Math.max(pace, ctx));
}

/**
 * Langue parlée commune (doc 06 §4 : L(A,B) = max sur les paires de langues).
 * Une seule langue en commun suffit pour communiquer : signal fort (1), sans
 * pénaliser la personne multilingue. Sans langue commune : neutre (0,5), jamais
 * éliminatoire ; liste vide d'un côté : composante indisponible (§3.3).
 */
export function languageScore(a: readonly string[], b: readonly string[]): number | null {
  if (a.length === 0 || b.length === 0) return null;
  const setB = new Set(b);
  return a.some((lang) => setB.has(lang)) ? 1 : LANG_NO_SHARE;
}

export function distanceScore(d: number | null, radiusA: number | null, radiusB: number | null): number | null {
  if (d === null || radiusA === null || radiusB === null) return null;
  const tau = Math.min(radiusA, radiusB);
  return tau > 0 ? safe01(Math.exp(-d / tau)) : null;
}

export function culturalScore(
  a: readonly string[], b: readonly string[], language: number | null, context: number | null = null,
): number | null {
  const ci = jaccard(a.filter((v) => CULTURAL_TAGS.has(v)), b.filter((v) => CULTURAL_TAGS.has(v)));
  const parts = [language, ci, context].filter((v): v is number => v !== null);
  return parts.length ? safe01(parts.reduce((sum, v) => sum + v, 0) / parts.length) : null;
}

/** S_val = min/max pondéré (02§5) avec importance W_HARD sur les valeurs non négociables. */
export function valuesScore(a: LoveFeatures, b: LoveFeatures): number | null {
  // Liste vide d'un côté = composante indisponible (renormalisation), jamais 0 pénalisant.
  if (a.values.length === 0 || b.values.length === 0) return null;
  const union = new Set([...a.values, ...b.values]);
  const inA = new Set(a.values);
  const inB = new Set(b.values);
  const hard = new Set([...a.hardValues, ...b.hardValues]);
  let num = 0;
  let den = 0;
  for (const v of union) {
    const weight = hard.has(v) ? W_HARD : 1;
    den += weight;
    if (inA.has(v) && inB.has(v)) num += weight;
  }
  return den > 0 ? safe01(num / den) : null;
}

export function buildComponents(a: LoveFeatures, b: LoveFeatures): Components {
  const d = a.position && b.position
    ? haversineKm(a.position.latitude, a.position.longitude, b.position.latitude, b.position.longitude)
    : null;
  const language = languageScore(a.languages, b.languages);
  const context = declaredContextScore(a.declaredContext, b.declaredContext);
  return {
    values: valuesScore(a, b),
    goal: goalsScore(a, b),
    language,
    culture: culturalScore(a.lifestyle, b.lifestyle, language, context),
    interests: jaccard(a.lifestyle, b.lifestyle),
    distance: distanceScore(d, a.radiusKm, b.radiusKm),
    context,
  };
}
