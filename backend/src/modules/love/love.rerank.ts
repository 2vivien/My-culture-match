/** MMR + caps + départage déterministe (spec §3.6, A6). Fonction pure. */
import type { Goal } from './love.types';

export interface Rankable {
  id: string;
  p: number;
  confidence: number;
  reciprocity: number;
  complete: number;
  tokens: Set<string>;
  country: string | null;
  goal: Goal | null;
}

export function tokenSimilarity(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  const union = new Set([...a, ...b]);
  if (union.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / union.size;
}

/** Clé complète : (−p, −C, −R, −complete, id ASC). */
export function compareRankable(a: Rankable, b: Rankable): number {
  return (b.p - a.p) || (b.confidence - a.confidence) || (b.reciprocity - a.reciprocity)
    || (b.complete - a.complete) || a.id.localeCompare(b.id);
}

function betterKey(candidate: Rankable, best: Rankable | undefined, mmr: number, bestMmr: number): boolean {
  if (!best) return true;
  return (mmr > bestMmr) || (mmr === bestMmr && compareRankable(candidate, best) < 0);
}

/**
 * Sélection gloutonne MMR : MMR(c) = λ·p(c) − (1−λ)·max sim(c,j).
 * Les caps sont relâchés uniquement si aucun candidat ne reste admissible (pool faible).
 */
export function rerank(
  items: Rankable[], k: number, lambda: number, maxPerCountry: number, maxPerGoal: number,
): Rankable[] {
  const pool = [...items];
  const selected: Rankable[] = [];
  const goal = Math.min(k, pool.length);
  while (selected.length < goal) {
    const pick = (respectCaps: boolean): Rankable | undefined => {
      let best: Rankable | undefined;
      let bestMmr = -Infinity;
      for (const item of pool) {
        const countries = selected.filter((s) => s.country !== null && s.country === item.country).length;
        const goals = selected.filter((s) => s.goal !== null && s.goal === item.goal).length;
        if (respectCaps && ((item.country !== null && countries >= maxPerCountry) || (item.goal !== null && goals >= maxPerGoal))) continue;
        const redundancy = selected.length ? Math.max(...selected.map((s) => tokenSimilarity(item.tokens, s.tokens))) : 0;
        const mmr = lambda * item.p - (1 - lambda) * redundancy;
        if (betterKey(item, best, mmr, bestMmr)) { best = item; bestMmr = mmr; }
      }
      return best;
    };
    const chosen = pick(true) ?? pick(false);
    if (!chosen) break;
    selected.push(chosen);
    pool.splice(pool.indexOf(chosen), 1);
  }
  return selected;
}
