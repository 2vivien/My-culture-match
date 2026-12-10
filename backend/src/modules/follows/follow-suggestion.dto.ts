import { buildReasons, formatLegacyReason } from './follow-suggestion.reasons';
import {
  isAbsent, type FollowSuggestionDto, type ScoredCandidate, type Term,
} from './follow-suggestion.types';

const round = (value: number): number => Math.round(value * 1e4) / 1e4;
const numeric = (value: Term): number | null => isAbsent(value) || !Number.isFinite(value) ? null : round(value);

/** DTO public : score à 4 décimales, signaux lisibles, raisons max 2 et `reason` historique. */
export function toFollowSuggestionDto(candidate: ScoredCandidate): FollowSuggestionDto {
  const { profile, score, signals } = candidate;
  return {
    id: profile.id, name: profile.name, username: profile.username, avatar: profile.avatar,
    isPrivate: profile.isPrivate, mutualCount: signals.mutualCount, mutualUsername: profile.mutualUsername,
    country: profile.country, score: round(score),
    signals: {
      interest: numeric(signals.interest), culture: numeric(signals.culture), language: numeric(signals.language),
      community: numeric(signals.community), graph: numeric(signals.graph), geo: numeric(signals.geo),
      activity: numeric(signals.activity), communication: numeric(signals.communication),
      completeness: numeric(signals.completeness), sharedValues: signals.sharedValues,
      sharedLanguages: signals.sharedLanguages, sharedTribes: signals.sharedTribes,
    },
    reasons: buildReasons(profile, signals),
    reason: formatLegacyReason(profile.mutualUsername, profile.mutualCount),
  };
}
