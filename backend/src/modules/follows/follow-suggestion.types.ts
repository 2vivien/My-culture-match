/** Sentinelle de dimension absente : exclue du numérateur ET du dénominateur. */
export const ABSENT: unique symbol = Symbol('ABSENT');
export type Absent = typeof ABSENT;
export type Term = number | Absent;
export const isAbsent = (value: Term): value is Absent => value === ABSENT;

export type SuggestionSource = 'fof' | 'tribe' | 'pool' | 'newcomer' | 'nearby' | 'event' | 'exploration';

/** Champs du lecteur utilisés par le score (aucune donnée sensible). */
export interface ViewerFeatures {
  values: readonly string[] | null;
  criteria: readonly string[] | null;
  languages: readonly string[] | null;
  country: string | null;
  intention: string | null;
  seeking: string | null;
  preference: string | null;
  diaspora: string | null;
  familyQuiz: string | null;
  tribeIds: readonly string[];
  bio: string | null;
}

/** Ligne profil sélectionnée en base, avant projection de confidentialité. */
export interface SuggestionRow {
  id: string; name: string; username: string; avatar: string | null; isPrivate: boolean;
  values: string[] | null; criteria: string[] | null; languages: string[] | null;
  intention: string | null; seeking: string | null; preference: string | null;
  diaspora: string | null; familyQuiz: string | null; bio: string | null;
  country: string | null; location: string | null;
  followersCount: number; lastLoginAt: Date | null; createdAt: Date;
  bannedAt: Date | null; age: number | null; profileCompleted: boolean;
}

/** Signaux locaux (amis communs, tribus, RSVP...) ajoutés lors du retrieval. */
export interface CandidateExtras {
  tribeIds: readonly string[];
  mutualCount: number;
  firstMutualId: string | null;
  mutualUsername: string | null;
  sharedRsvpCount: number;
  distanceKm: number | null;
  geoAuthorized: boolean;
  source: SuggestionSource;
  /** Candidat issu du tirage déterministe S7 : éligible aux slots de sérendipité. */
  exploration: boolean;
}

/** Profil sûr : aucun champ sensible (ethnie, région, village, racines, résidence, IP, level, xp, glow). */
export interface SafeProfile extends ViewerFeatures, CandidateExtras {
  id: string; name: string; username: string; avatar: string | null; isPrivate: boolean;
  country: string | null; // déjà masqué si countryVisibility le refuse
  city: string | null; // `location` déclarée, normalisée ; diversité uniquement, jamais score/raison
  topTribeId: string | null;
  connectorId: string | null;
  followersCount: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  communication: Term;
}

export interface Signals {
  interest: Term; culture: Term; country: Term; language: Term; community: Term; graph: Term;
  geo: Term; activity: Term; communication: Term; completeness: number;
  sharedValues: number; sharedLanguages: number; sharedTribes: number;
  mutualCount: number; daysSinceCreation: number;
}

export interface ScoredCandidate { profile: SafeProfile; score: number; signals: Signals }
export interface SuggestContext { now: number; communication: Term }

export interface FollowSuggestionDto {
  id: string; name: string; username: string; avatar: string | null; isPrivate: boolean;
  mutualCount: number; mutualUsername: string | null; reason: string; country: string | null;
  score: number; signals: Record<string, number | null>; reasons: string[];
}
