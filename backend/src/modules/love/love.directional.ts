/** Score directionnel A→B : préférences de A projetées sur le profil de B (§3.4, grille 02§4). */
import { distanceScore } from './love.components';
import { coverage, haversineKm, safe01 } from './love.math';
import { BETA, S_PRIOR, W4 } from './love.config';
import { EMPTY_PAIR_CONTEXT } from './love.pair-signals';
import type { Components, LoveFeatures, PairContext } from './love.types';

export function sigmoid(z: number): number {
  if (!Number.isFinite(z)) return S_PRIOR;
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const e = Math.exp(z);
  return e / (1 + e);
}

/**
 * Couverture asymétrique : sᴬ_val = |V_A∩V_B|/|V_A| (hardValues si présentes),
 * sᴬ_lifestyle = |L_A∩L_B|/|L_A| (exigences de A), culture commune, distance au rayon déclaré par A.
 * `interests` utilise la similarité de Jaccard symétrique (composante W10), `lifestyle` la
 * couverture asymétrique : deux termes distincts, aucun doublon, somme des poids W4 inchangée.
 * novelty est la nouveauté du candidat pour A (historique de A) ; comm est une propriété de paire.
 * Elles sont exclues (poids renormalisé) tant que leur contexte est indisponible.
 */
/**
 * Couverture lifestyle pondérée par le partage déclaré (Q6) : un centre d'intérêt
 * « à partager absolument » (×2) pèse plus qu'un centre d'intérêt « personnel » (×0,5) ;
 * les autres gardent le poids 1 historique. Sans déclaration : couverture simple inchangée.
 */
export function lifestyleCoverageWeighted(a: LoveFeatures, b: LoveFeatures): number | null {
  if (a.lifestyle.length === 0) return null;
  const shared = new Set(a.lifestyleShared ?? []);
  const personal = new Set(a.lifestylePersonal ?? []);
  const target = new Set(b.lifestyle);
  let total = 0;
  let hit = 0;
  for (const item of a.lifestyle) {
    const w = shared.has(item) ? 2 : personal.has(item) ? 0.5 : 1;
    total += w;
    if (target.has(item)) hit += w;
  }
  return safe01(hit / total);
}

export function directionalScore(
  a: LoveFeatures, b: LoveFeatures, components: Components, context: PairContext = EMPTY_PAIR_CONTEXT,
): number {
  const d = a.position && b.position
    ? haversineKm(a.position.latitude, a.position.longitude, b.position.latitude, b.position.longitude)
    : null;
  const parts: Array<[keyof typeof W4, number | null]> = [
    ['values', coverage(a.hardValues.length ? a.hardValues : a.values, b.values)],
    ['goal', components.goal],
    ['interests', components.interests],
    ['lifestyle', lifestyleCoverageWeighted(a, b)],
    ['culture', components.culture],
    ['distance', distanceScore(d, a.radiusKm, a.radiusKm)],
    // comm est symétrique (propriété de la conversation) ; novelty reste propre à A.
    ['comm', context.comm],
    ['novelty', context.novelty],
  ];
  let numerator = 0;
  let denominator = 0;
  for (const [key, value] of parts) {
    if (value === null || !Number.isFinite(value)) continue;
    numerator += W4[key] * value;
    denominator += W4[key];
  }
  return denominator > 0 ? (safe01(numerator / denominator) ?? S_PRIOR) : S_PRIOR;
}

/** P_A(B) = σ(β·(S_dir − 0,5)). */
export function preference(
  a: LoveFeatures, b: LoveFeatures, components: Components, context: PairContext = EMPTY_PAIR_CONTEXT,
): number {
  return sigmoid(BETA * (directionalScore(a, b, components, context) - 0.5));
}
