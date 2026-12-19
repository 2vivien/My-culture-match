export type LoveGlow = 'orange' | 'red' | 'blue' | 'turquoise' | 'violet' | 'none';

/** Demande Love reçue : type propre au système Love, indépendant des relations sociales. */
export interface LoveRequestUser {
  id: string;
  name: string;
  avatar: string;
  avatarSeed?: string | null;
  glow?: LoveGlow;
  receivedAt?: string;
  sentAt?: string;
  matchScore: number;
  country: string;
  countryFlag?: string;
  countryCode?: string;
  interests?: string[];
  age?: number;
  /** Valeurs réellement en commun avec la personne connectée. */
  sharedValues?: string[];
  /** Langues réellement en commun avec la personne connectée. */
  sharedLanguages?: string[];
  /** Origines réellement en commun ; chaque champ présent seulement si les deux déclarations sont égales. */
  sharedOrigin?: { country?: string; region?: string; city?: string; ethnicity?: string };
  /** Distance GPS en km si les deux positions sont partagées ; sinon absente (repli pays). */
  distanceKm?: number;
  /** Pourcentages d'affinité par dimension, calculés par le moteur pour cette demande reçue. */
  breakdown?: LoveSearchBreakdown;
}

export interface LoveMatch {
  id: string;
  /** Conversation associée au match mutualisé (messages Love). */
  conversationId?: string | null;
  /** Match mutuel/réciproque renvoyé par /api/love/active — PAS une présence en ligne. */
  connected?: boolean;
  name: string;
  age: number;
  gender: 'female' | 'male' | 'non-binary';
  country: string;
  flag: string;
  avatar: string;
  matchScore: number;
  online: boolean;
  interest: string;
  about: string;
  tribes?: string[];
  languages?: string[];
  /** Langues réellement en commun avec la personne connectée (intersection viewer/candidat). */
  sharedLanguages?: string[];
  /** Origines réellement en commun ; chaque champ présent seulement si les deux déclarations sont égales. `city` = ville d'origine déclarée (colonne village). */
  sharedOrigin?: { country?: string; region?: string; city?: string; ethnicity?: string };
  /** Distance GPS en km si les deux positions sont partagées ; sinon absente (repli pays). */
  distanceKm?: number;
}

export interface LoveFilters {
  origin: string;
  location: string;
  distance: string;
  ageRange: [number, number];
  gender: 'Hommes' | 'Femmes' | 'Tout le monde';
}

export interface LoveSearchBreakdown {
  values: number;
  goals: number;
  language: number;
  culture: number;
  interests: number;
}

export interface LoveSearchResult extends LoveMatch {
  rank: number;
  reasons: string[];
  breakdown: LoveSearchBreakdown;
}

export interface LoveSearchResponse {
  query: string;
  criteria: Record<string, unknown>;
  results: LoveSearchResult[];
  remainingSearches: number;
}

export interface LoveSearchQuota {
  /** Plafond quotidien (0 = illimité). */
  limit: number;
  used: number;
  /** Recherches restantes aujourd'hui ; -1 quand c'est illimité. */
  remaining: number;
  unlimited?: boolean;
}
