/** DTO breakdown (A4) et jetons de redondance pour le MMR. */
import { S_PRIOR } from './love.config';
import { jaccard } from './love.math';
import type { LoveBreakdown, LoveFeatures } from './love.types';

/**
 * Jetons sûrs pour la redondance MMR : valeurs, lifestyle, langues.
 * Le pays n'entre jamais dans les jetons (même interne) : il n'intervient que via le quota pays du rerank.
 */
export function loveTokens(f: LoveFeatures): Set<string> {
  return new Set([...f.values, ...f.lifestyle, ...f.languages]);
}

export function simTokens(a: LoveFeatures, b: LoveFeatures): number {
  return jaccard([...loveTokens(a)], [...loveTokens(b)]) ?? 0;
}

/** Entiers round(100·S) clampés [0,100] ; indisponible = 50. */
export function toBreakdown(c: {
  values: number | null; goal: number | null; language: number | null;
  culture: number | null; interests: number | null;
}): LoveBreakdown {
  const pct = (v: number | null) => v === null || !Number.isFinite(v)
    ? Math.round(100 * S_PRIOR)
    : Math.min(100, Math.max(0, Math.round(100 * v)));
  return { values: pct(c.values), goals: pct(c.goal), language: pct(c.language), culture: pct(c.culture), interests: pct(c.interests) };
}
