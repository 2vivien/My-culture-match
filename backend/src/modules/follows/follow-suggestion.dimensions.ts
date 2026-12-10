import { EVENT_CAP, EVENT_SATURATION, RECENCY_HALF_LIFE_DAYS } from './follow-suggestion.constants';
import {
  clamp01, geoAffinity, jaccardTerm, logPopularity, saturation, singletonTerm,
  tokenSet, weightedMean,
} from './follow-suggestion.operators';
import {
  ABSENT, type SafeProfile, type Signals, type SuggestContext, type ViewerFeatures,
} from './follow-suggestion.types';

const DAY_MS = 86400000;
const COMPLETENESS_FIELDS = [
  'values', 'languages', 'criteria', 'intention', 'seeking',
  'preference', 'diaspora', 'familyQuiz', 'bio',
] as const satisfies readonly (keyof ViewerFeatures)[];

function overlapCount(a: readonly string[] | null | undefined, b: readonly string[] | null | undefined): number {
  const left = tokenSet(a);
  let count = 0;
  for (const item of tokenSet(b)) if (left.has(item)) count += 1;
  return count;
}

/** Confiance dans le score, pas récompense de popularité (9 champs non sensibles). */
export function completenessOf(profile: SafeProfile): number {
  let filled = 0;
  for (const field of COMPLETENESS_FIELDS) {
    const value = profile[field];
    if (typeof value === 'string' ? value.trim().length > 0 : Array.isArray(value) ? value.length > 0 : false) filled += 1;
  }
  return clamp01(filled / COMPLETENESS_FIELDS.length);
}

/** Toutes les sous-dimensions ; une dimension absente vaut ABSENT, jamais 0. */
export function dimensionSignals(
  candidate: SafeProfile,
  viewer: ViewerFeatures,
  context: Partial<SuggestContext> = {},
): Signals {
  const now = context.now ?? Date.now();
  const interest = weightedMean([
    { weight: 2, value: jaccardTerm(candidate.values, viewer.values) },
    { weight: 1, value: jaccardTerm(candidate.criteria, viewer.criteria) },
  ]);
  // Pays retiré AVANT le calcul s'il est masqué (SafeProfile.country vaut alors null).
  const country = singletonTerm(candidate.country, viewer.country);
  const culture = weightedMean([
    { weight: 2, value: country },
    { weight: 1, value: singletonTerm(candidate.diaspora, viewer.diaspora) },
    { weight: 1, value: singletonTerm(candidate.preference, viewer.preference) },
    { weight: 1, value: singletonTerm(candidate.familyQuiz, viewer.familyQuiz) },
  ]);
  const lastLogin = candidate.lastLoginAt?.getTime();
  const recency = lastLogin !== undefined && Number.isFinite(lastLogin)
    ? clamp01(Math.pow(2, -(now - lastLogin) / (DAY_MS * RECENCY_HALF_LIFE_DAYS))) : ABSENT;
  const eventTerm = 1 - Math.exp(-EVENT_SATURATION * Math.min(Math.max(candidate.sharedRsvpCount, 0), EVENT_CAP));
  const created = candidate.createdAt.getTime();
  return {
    interest, culture, country,
    language: jaccardTerm(candidate.languages, viewer.languages),
    community: jaccardTerm(candidate.tribeIds, viewer.tribeIds),
    graph: saturation(candidate.mutualCount),
    geo: candidate.geoAuthorized ? geoAffinity(candidate.distanceKm) : ABSENT,
    activity: weightedMean([
      { weight: 0.55, value: recency },
      { weight: 0.30, value: eventTerm },
      { weight: 0.15, value: logPopularity(candidate.followersCount) },
    ]),
    communication: context.communication !== undefined ? context.communication : candidate.communication,
    completeness: completenessOf(candidate),
    sharedValues: overlapCount(candidate.values, viewer.values),
    sharedLanguages: overlapCount(candidate.languages, viewer.languages),
    sharedTribes: overlapCount(candidate.tribeIds, viewer.tribeIds),
    mutualCount: candidate.mutualCount,
    daysSinceCreation: Number.isFinite(created) ? Math.max(0, (now - created) / DAY_MS) : 0,
  };
}
