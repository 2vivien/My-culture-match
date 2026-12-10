import { WEIGHTS } from './follow-suggestion.constants';
import { dimensionSignals } from './follow-suggestion.dimensions';
import { clamp01, weightedMean } from './follow-suggestion.operators';
import {
  isAbsent, type SafeProfile, type ScoredCandidate, type SuggestContext, type ViewerFeatures,
} from './follow-suggestion.types';

/**
 * F(A,B) : seules les dimensions renseignées des DEUX profils comptent (absentes = neutralisées).
 * Champs sensibles absents de `SafeProfile` ; distance uniquement si autorisée.
 * Renvoie un score fini dans [0,1], arrondi à 6 décimales.
 */
export function scoreFollowSuggestion(
  candidate: SafeProfile,
  viewer: ViewerFeatures,
  context: Partial<SuggestContext> = {},
): ScoredCandidate {
  const signals = dimensionSignals(candidate, viewer, context);
  const total = weightedMean([
    { weight: WEIGHTS.interest, value: signals.interest },
    { weight: WEIGHTS.culture, value: signals.culture },
    { weight: WEIGHTS.language, value: signals.language },
    { weight: WEIGHTS.community, value: signals.community },
    { weight: WEIGHTS.graph, value: signals.graph },
    { weight: WEIGHTS.geo, value: signals.geo },
    { weight: WEIGHTS.activity, value: signals.activity },
    // Toujours ABSENT côté pipeline : aucune conversation A↔B avant le follow (voir service).
    { weight: WEIGHTS.communication, value: signals.communication },
    { weight: WEIGHTS.completeness, value: signals.completeness },
  ]);
  return { profile: candidate, score: isAbsent(total) ? 0 : Math.round(clamp01(total) * 1e6) / 1e6, signals };
}
