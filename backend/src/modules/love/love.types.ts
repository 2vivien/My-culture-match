/** Types purs du moteur Love V2 — aucun accès DB/Redis, aucune donnée sensible. */
import type { AstrologyChart } from './love.astro';

/** Communication préférée déclarée (Q7). `none` = sans préférence → signal indisponible. */
export type LoveCommunication = 'frequent' | 'daily' | 'weekly' | 'spontaneous' | 'none';
/** Gestion d'un désaccord déclarée (Q8). `depends` = neutre → signal indisponible. */
export type LoveConflictStyle = 'immediate' | 'distance' | 'reflect' | 'written' | 'depends';

export type Goal = 'serious' | 'casual' | 'open';

/**
 * Objectifs déclarés au questionnaire (Q1), distincts du rythme relationnel (Q2 → `goal`) :
 * contexte de ranking, jamais fusionnés avec `relationship`. `progressive` = relation
 * évolutive ; `intercultural` = contexte interculturel, distinct du rythme.
 */
export type LoveGoal = 'serious' | 'progressive' | 'open' | 'intercultural';

/**
 * Contexte culturel déclaré, interne au moteur : base du score culturel.
 * Seuls les points d'origine réellement partagés (égalité stricte des deux
 * déclarations) sont affichés, via `sharedOrigin` du DTO ; les valeurs non
 * partagées ne sortent jamais. Valeurs normalisées (égalité stricte) ou null.
 * `situationDetails` (données de tiers) n'est jamais projeté ici.
 */
export interface LoveDeclaredContext {
  ethnicity?: string | null;
  region?: string | null;
  village?: string | null;
  residenceCountry?: string | null;
  residenceRegion?: string | null;
  residenceCity?: string | null;
  residenceSource?: 'user' | 'ip' | null;
  situation?: string | null;
}

export interface LoveFeatures {
  id: string;
  values: string[];
  hardValues: string[];
  /** Optionnel : sous-ensemble explicitement négociable ; absent = rétrocompatibilité. */
  softValues?: string[];
  lifestyle: string[];
  /** Centres d'intérêt « à partager absolument » / « personnels » (Q6) ; absents = égal. */
  lifestyleShared?: string[];
  lifestylePersonal?: string[];
  communication?: LoveCommunication;
  conflictStyle?: LoveConflictStyle;
  /**
   * Thème natal calculé, uniquement si l'astrologie est activée dans le profil (opt-in, 07).
   * Jamais un filtre : au plus ASTRO_WEIGHT du score, et seulement si les deux l'ont.
   */
  astro?: AstrologyChart | null;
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
  /** Pays interne brut (critère pays explicite + quota) ; jamais exposé par le DTO. */
  country: string | null;
  /** Origine/résidence déclarée/situation normalisées ; absent = aucun champ déclaré. */
  declaredContext?: LoveDeclaredContext | null;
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
  /** Contexte culturel déclaré agrégé (interne) ; optionnel pour les fixtures anciennes. */
  context?: number | null;
}

/** DTO front existant : five nombres, indisponible = 50 (A4). */
export interface LoveBreakdown {
  values: number;
  goals: number;
  language: number;
  culture: number;
  interests: number;
}

/** Points d'origine partagés affichés dans le popup ; `city` = ville d'origine déclarée (colonne village). */
export interface LoveSharedOrigin {
  country?: string;
  region?: string;
  city?: string;
  ethnicity?: string;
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
  /** Langues réellement parlées par les deux personnes (intersection) ; absentes = aucune en commun connue. */
  sharedLanguages?: string[];
  /** Origines réellement en commun (pays, région, ville, ethnie de la personne) ; chaque champ présent seulement si les deux déclarations sont égales. */
  sharedOrigin?: LoveSharedOrigin;
  /** Affinité astrologique séparée (07) : présente seulement si les deux ont opt-in. */
  astro?: { score: number; label: string };
  /** Distance GPS arrondie en km ; présente seulement si les deux ont partagé leur position. */
  distanceKm?: number;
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
  /** Idem DTO : jamais dans breakdown/reasons, jamais un critère d'exclusion. */
  astro?: { score: number; label: string };
}
