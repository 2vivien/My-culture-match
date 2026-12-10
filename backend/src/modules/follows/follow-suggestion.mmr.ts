import {
  CAPS, MMR_LAMBDA, MIN_SERENDIPITY_SCORE, SERENDIPITY_SLOTS, TOP_N,
} from './follow-suggestion.constants';
import { jaccard, singletonTerm, weightedMean } from './follow-suggestion.operators';
import { isAbsent, type SafeProfile, type ScoredCandidate } from './follow-suggestion.types';

const byRank = (a: ScoredCandidate, b: ScoredCandidate): number =>
  b.score - a.score || (a.profile.id < b.profile.id ? -1 : a.profile.id > b.profile.id ? 1 : 0);

/** Similarité de rerank : profil (valeurs, langues, tribus, pays visible) — jamais de champ sensible. */
export function similarity(a: SafeProfile, b: SafeProfile): number {
  const value = weightedMean([
    { weight: 0.4, value: jaccard(a.values, b.values) },
    { weight: 0.3, value: jaccard(a.languages, b.languages) },
    { weight: 0.2, value: jaccard(a.tribeIds, b.tribeIds) },
    { weight: 0.1, value: singletonTerm(a.country, b.country) },
  ]);
  return isAbsent(value) ? 0 : value;
}

function allowed(candidate: SafeProfile, chosen: readonly ScoredCandidate[]): boolean {
  const city = candidate.city;
  const cityCount = chosen.filter((item) => item.profile.city === city).length;
  if (cityCount >= (city === null ? CAPS.unknownCity : CAPS.sameCity)) return false;
  if (candidate.topTribeId && chosen.filter((item) => item.profile.topTribeId === candidate.topTribeId).length >= CAPS.sameTopTribe) return false;
  if (candidate.connectorId && chosen.filter((item) => item.profile.connectorId === candidate.connectorId).length >= CAPS.sameConnector) return false;
  return true;
}

/** MMR glouton déterministe : lambda * pertinence - (1-lambda) * max similarité déjà retenue. */
function pick(pool: readonly ScoredCandidate[], chosen: ScoredCandidate[], count: number): void {
  const remaining = new Set(pool);
  const selectedIds = new Set(chosen.map((item) => item.profile.id));
  while (chosen.length < count && remaining.size > 0) {
    let best: ScoredCandidate | null = null;
    let bestValue = -Infinity;
    for (const candidate of remaining) {
      if (selectedIds.has(candidate.profile.id) || !allowed(candidate.profile, chosen)) continue;
      let maxSimilarity = 0;
      for (const selected of chosen) maxSimilarity = Math.max(maxSimilarity, similarity(candidate.profile, selected.profile));
      const value = MMR_LAMBDA * candidate.score - (1 - MMR_LAMBDA) * maxSimilarity;
      if (value > bestValue || (value === bestValue && best !== null && candidate.profile.id < best.profile.id)) {
        best = candidate;
        bestValue = value;
      }
    }
    if (best === null) break;
    remaining.delete(best);
    selectedIds.add(best.profile.id);
    chosen.push(best);
  }
}

/** top 20 diversifié, avec 2 slots d'exploration (score >= 0.2) placés en fin de liste. */
export function mmrSelect(scored: readonly ScoredCandidate[], limit = TOP_N): ScoredCandidate[] {
  const sorted = [...scored].sort(byRank);
  const regular = sorted.filter((item) => !item.profile.exploration);
  const exploration = sorted.filter((item) => item.profile.exploration && item.score >= MIN_SERENDIPITY_SCORE);
  const reserve = Math.min(SERENDIPITY_SLOTS, Math.floor(limit / 10));
  const chosen: ScoredCandidate[] = [];
  pick(regular, chosen, limit - reserve);
  pick(exploration, chosen, limit);
  pick(regular, chosen, limit); // comble les slots d'exploration non pourvus
  return chosen;
}
