/** Types purs du moteur Love V2 — aucun accès DB/Redis, aucune donnée sensible. */

export type Goal = 'serious' | 'casual' | 'open';

/**
 * Objectifs déclarés au questionnaire (Q1), distincts du rythme relationnel (Q2 → `goal`) :
 * contexte de ranking, jamais fusionnés avec `relationship`. `progressive` = relation
 * évolutive ; `intercultural` = contexte interculturel, distinct du rythme.
 */
export type LoveGoal = 'serious' | 'progressive' | 'open' | 'intercultural';

export interface LoveFeatures {
  id: string;
  values: string[];
  hardValues: string[];
  /** Optionnel : sous-ensemble explicitement négociable ; absent = rétrocompatibilité. */
  softValues?: string[];
  lifestyle: string[];
  languages: string[];
  goal: Goal | null;
  /** Objectifs Q1 déclarés ; absent/undefined = profil sans questionnaire (rétrocompat). */
  goals?: LoveGoal[];
  intercultural: boolean;
  radiusKm: number | null; // null = ∞ (country/international)
  position: { latitude: number; longitude: number } | null;
  completed: boolean;
  age: number | null;
  gender: string | null;
  country: string | null; // déjà masqué par maskForViewer
}

/** Signaux de paire préchargés en une requête bornée ; null = indisponible (renormalisation). */
export interface PairContext {
  comm: number | null;
  novelty: number | null;
}

/** Ensemble fermé des dimensions signalées comme indisponibles (amendement A4). */
export type UnavailableDimension =
  | 'values' | 'goals' | 'language' | 'culture' | 'interests'
  | 'distance' | 'communication' | 'novelty';

/** Composantes intrinsèques ; null = indisponible (exclue, poids renormalisé). */
export interface Components {
  values: number | null;
  goal: number | null;
  language: number | null;
  culture: number | null;
  interests: number | null;
  distance: number | null;
}

/** DTO front existant : five nombres, indisponible = 50 (A4). */
export interface LoveBreakdown {
  values: number;
  goals: number;
  language: number;
  culture: number;
  interests: number;
}

export interface LoveCandidateDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  country: string | null;
  gender: string | null;
  age: number | null;
  matchScore: number;
  sharedValues: string[];
}

export interface LoveSearchResult extends LoveCandidateDto {
  rank: number;
  reasons: string[];
  breakdown: LoveBreakdown;
  confidence?: number;
  raw?: number;
  unavailable?: UnavailableDimension[];
}

export interface PairScore {
  ui: number;
  p: number;
  raw: number;
  confidence: number;
  reciprocity: number;
  directedAB: number;
  directedBA: number;
  components: Components;
  breakdown: LoveBreakdown;
  unavailable: UnavailableDimension[];
  reasons: string[];
}
