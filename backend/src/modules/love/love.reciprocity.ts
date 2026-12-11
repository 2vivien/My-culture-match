/** Réciprocité géométrique, fusion W10, confiance et calibration (spec §3.5). */
import { synastry } from './love.astro';
import { buildComponents } from './love.components';
import { toBreakdown } from './love.breakdown';
import { coverage as lifestyleCoverage, safe01 } from './love.math';
import { ASTRO_WEIGHT, CAL_A, CAL_B, S_PRIOR, SCORE_UI_MAX, W10 } from './love.config';
import { preference, sigmoid } from './love.directional';
import { buildReasons } from './love.explanations';
import { EMPTY_PAIR_CONTEXT } from './love.pair-signals';
import type { Components, LoveCommunication, LoveConflictStyle, LoveFeatures, PairContext, PairScore, UnavailableDimension } from './love.types';

/**
 * Compatibilité de communication déclarée (Q7) : même préférence = 1 ; proximités
 * frequent/daily/weekly entre 0,7 et 0,85 ; spontané = 0,6 avec tous. `none` ou absent
 * des deux côtés = indisponible (null), jamais une pénalité.
 */
export function communicationScore(a?: LoveCommunication, b?: LoveCommunication): number | null {
  if (!a || !b || a === 'none' || b === 'none') return null;
  if (a === b) return 1;
  if (a === 'spontaneous' || b === 'spontaneous') return 0.6;
  const key = [a, b].sort().join('-');
  return key === 'daily-frequent' ? 0.85 : key === 'daily-weekly' ? 0.75 : 0.7;
}

/**
 * Compatibilité de gestion d'un désaccord (Q8) : différente ≠ incompatible — plancher 0,5.
 * Même style = 1 ; `depends` ou absent = indisponible (null).
 */
export function conflictScore(a?: LoveConflictStyle, b?: LoveConflictStyle): number | null {
  if (!a || !b || a === 'depends' || b === 'depends') return null;
  if (a === b) return 1;
  const key = [a, b].sort().join('-');
  const table: Record<string, number> = {
    'distance-immediate': 0.5, 'immediate-reflect': 0.65, 'immediate-written': 0.6,
    'distance-reflect': 0.8, 'distance-written': 0.7, 'reflect-written': 0.75,
  };
  return table[key] ?? 0.6;
}

/** Communication effective : moyenne des sources disponibles (comportement mesuré, déclaré). */
function effectiveComm(a: LoveFeatures, b: LoveFeatures, behavioral: number | null): number | null {
  const parts = [behavioral, communicationScore(a.communication, b.communication), conflictScore(a.conflictStyle, b.conflictStyle)]
    .filter((v): v is number => v !== null && Number.isFinite(v));
  return parts.length > 0 ? (safe01(parts.reduce((s, v) => s + v, 0) / parts.length) ?? null) : null;
}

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
  // Communication effective : comportement mesuré + préférences déclarées (Q7/Q8), sources
  // disponibles moyennées ; elle pilote les deux sens et la composante W10, symétrique.
  const effComm = effectiveComm(a, b, context.comm);
  const effectiveContext: PairContext = effComm === context.comm ? context : { ...context, comm: effComm };
  // b n'a rien demandé : son score directionnel est calculé sans les mots-clés de a.
  const directedBA = preference(b, a, components, { comm: effComm, novelty: null });
  if (keywordLifestyle.length > 0) {
    const kc = lifestyleCoverage([...keywordLifestyle], b.lifestyle);
    // Souple dans les deux sens : un mot-clé absent chez le candidat ne pénalise jamais —
    // seul un recouvrement strictement positif relève la composante (depuis null ou non).
    if (kc !== null && kc > 0) components.interests = Math.max(components.interests ?? 0, kc);
  }
  // a = demandeur : son historique d'exposition est disponible ; celui de b ne l'est pas.
  const directedAB = preference(a, b, components, effectiveContext);
  const r = reciprocity(directedAB, directedBA);
  const { raw, coverage } = intrinsic(components, r, effectiveContext);
  // Astrologie (07) : affinité séparée toujours exposée si les deux ont opt-in ; le score
  // scientifique ne reçoit qu'ASTRO_WEIGHT (3 %) au maximum. Jamais un filtre, jamais une
  // composante du breakdown ni une raison.
  let blended = raw;
  let astro: PairScore['astro'];
  if (a.astro && b.astro) {
    const syn = synastry(a.astro, b.astro);
    astro = { score: Math.round(100 * syn.score), label: syn.label };
    blended = safe01((1 - ASTRO_WEIGHT) * raw + ASTRO_WEIGHT * syn.score) ?? raw;
  }
  const c = confidence(coverage, a.completed, b.completed);
  const sConf = c * blended + (1 - c) * S_PRIOR;
  const p = sigmoid(CAL_A * sConf + CAL_B);
  const rounded = Math.round(SCORE_UI_MAX * p);
  const ui = Number.isFinite(rounded) ? Math.min(SCORE_UI_MAX, Math.max(0, rounded)) : 0;
  return {
    ui, p, raw: blended, confidence: c, reciprocity: r, directedAB, directedBA, components,
    breakdown: toBreakdown(components), unavailable: unavailableFrom(components, effectiveContext), reasons: buildReasons(components),
    ...(astro ? { astro } : {}),
  };
}
