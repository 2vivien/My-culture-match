/** Réciprocité géométrique, fusion W10, confiance et calibration (spec §3.5). */
import { buildComponents } from './love.components';
import { toBreakdown } from './love.breakdown';
import { coverage as lifestyleCoverage, safe01 } from './love.math';
import { CAL_A, CAL_B, S_PRIOR, SCORE_UI_MAX, W10 } from './love.config';
import { preference, sigmoid } from './love.directional';
import { buildReasons } from './love.explanations';
import { EMPTY_PAIR_CONTEXT } from './love.pair-signals';
import type { Components, LoveFeatures, PairContext, PairScore, UnavailableDimension } from './love.types';

export function reciprocity(pab: number, pba: number): number {
  const a = Number.isFinite(pab) ? Math.min(1, Math.max(0, pab)) : 0;
  const b = Number.isFinite(pba) ? Math.min(1, Math.max(0, pba)) : 0;
  const value = Math.sqrt(a * b);
  return Number.isFinite(value) ? value : 0;
}

function intrinsic(components: Components, r: number, context: PairContext): { raw: number; coverage: number } {
  const parts: Array<[keyof typeof W10, number | null]> = [
    ['recip', r], ['values', components.values], ['goal', components.goal],
    ['comm', context.comm], ['interests', components.interests], ['culture', components.culture],
    ['distance', components.distance], ['novelty', context.novelty],
  ];
  let numerator = 0;
  let coverage = 0;
  for (const [key, value] of parts) {
    if (value === null || !Number.isFinite(value)) continue;
    numerator += W10[key] * value;
    coverage += W10[key];
  }
  return { raw: coverage > 0 ? (safe01(numerator / coverage) ?? S_PRIOR) : S_PRIOR, coverage };
}

/** C = coverage · conf_src(1,00) · complete ; complete = min(0,5+0,5c_A, 0,5+0,5c_B). */
export function confidence(coverage: number, completedA: boolean, completedB: boolean): number {
  const complete = Math.min(0.5 + 0.5 * (completedA ? 1 : 0), 0.5 + 0.5 * (completedB ? 1 : 0));
  const value = coverage * complete;
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function unavailableFrom(components: Components, context: PairContext): UnavailableDimension[] {
  const out: UnavailableDimension[] = [];
  if (components.values === null) out.push('values');
  if (components.goal === null) out.push('goals');
  if (components.language === null) out.push('language');
  if (components.culture === null) out.push('culture');
  if (components.interests === null) out.push('interests');
  if (components.distance === null) out.push('distance');
  if (context.comm === null) out.push('communication');
  if (context.novelty === null) out.push('novelty');
  return out;
}

/**
 * UI = clamp(round(97·σ(a·S_conf+b)), 0, 97) — aucun plancher 50.
 * `keywordLifestyle` (#336) : signaux lifestyle issus des mots-clés de la demande. Signal
 * souple du seul côté demandeur — jamais un filtre — relevé au plus au niveau de la
 * couverture des intérêts déclarés, sans nouveau poids ni double comptage.
 */
export function scorePair(
  a: LoveFeatures, b: LoveFeatures, context: PairContext = EMPTY_PAIR_CONTEXT, keywordLifestyle: readonly string[] = [],
): PairScore {
  const components = buildComponents(a, b);
  // b n'a rien demandé : son score directionnel est calculé sans les mots-clés de a.
  const directedBA = preference(b, a, components, { comm: context.comm, novelty: null });
  if (keywordLifestyle.length > 0) {
    const kc = lifestyleCoverage([...keywordLifestyle], b.lifestyle);
    // Souple dans les deux sens : un mot-clé absent chez le candidat ne pénalise jamais —
    // seul un recouvrement strictement positif relève la composante (depuis null ou non).
    if (kc !== null && kc > 0) components.interests = Math.max(components.interests ?? 0, kc);
  }
  // a = demandeur : son historique d'exposition est disponible ; celui de b ne l'est pas.
  const directedAB = preference(a, b, components, context);
  const r = reciprocity(directedAB, directedBA);
  const { raw, coverage } = intrinsic(components, r, context);
  const c = confidence(coverage, a.completed, b.completed);
  const sConf = c * raw + (1 - c) * S_PRIOR;
  const p = sigmoid(CAL_A * sConf + CAL_B);
  const rounded = Math.round(SCORE_UI_MAX * p);
  const ui = Number.isFinite(rounded) ? Math.min(SCORE_UI_MAX, Math.max(0, rounded)) : 0;
  return {
    ui, p, raw, confidence: c, reciprocity: r, directedAB, directedBA, components,
    breakdown: toBreakdown(components), unavailable: unavailableFrom(components, context), reasons: buildReasons(components),
  };
}
