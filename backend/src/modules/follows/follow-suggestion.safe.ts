import { normalizeToken } from './follow-suggestion.operators';
import { ABSENT, type CandidateExtras, type SafeProfile, type SuggestionRow, type Term } from './follow-suggestion.types';

/**
 * Projection sûre : aucun champ sensible n'est recopié, le pays est mis à null si sa visibilité
 * le refuse, et la distance ne reste disponible que côté serveur pour la dimension geo.
 */
export function toSafeFeatures(
  row: SuggestionRow,
  extras: CandidateExtras,
  countryVisible: boolean,
  communication: Term = ABSENT,
): SafeProfile {
  const tribes = [...extras.tribeIds].sort();
  return {
    id: row.id, name: row.name, username: row.username, avatar: row.avatar, isPrivate: row.isPrivate,
    values: row.values, criteria: row.criteria, languages: row.languages,
    intention: row.intention, seeking: row.seeking, preference: row.preference,
    diaspora: row.diaspora, familyQuiz: row.familyQuiz, bio: row.bio,
    country: countryVisible ? row.country : null,
    city: row.location ? normalizeToken(row.location) : null,
    tribeIds: tribes, topTribeId: tribes[0] ?? null, connectorId: extras.firstMutualId,
    mutualCount: extras.mutualCount, firstMutualId: extras.firstMutualId, mutualUsername: extras.mutualUsername,
    sharedRsvpCount: extras.sharedRsvpCount, distanceKm: extras.distanceKm,
    geoAuthorized: extras.geoAuthorized, source: extras.source, exploration: extras.exploration, communication,
    followersCount: row.followersCount, lastLoginAt: row.lastLoginAt, createdAt: row.createdAt,
  };
}
