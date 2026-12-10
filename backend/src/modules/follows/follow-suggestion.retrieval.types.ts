import type { SuggestionRow, SuggestionSource, ViewerFeatures } from './follow-suggestion.types';

/** Signaux locaux accumulés lors du retrieval multi-sources (un seul objet par candidat). */
export interface SourceMetadata {
  source: SuggestionSource;
  mutualCount: number;
  firstMutualId: string | null;
  mutualUsername: string | null;
  distanceKm: number | null;
  geoAuthorized: boolean;
  sharedRsvpCount: number;
  exploration: boolean;
}

export interface RetrievalResult {
  viewer: ViewerFeatures;
  viewerBanned: boolean;
  candidates: SuggestionRow[];
  /** Tribus rejointes par candidat, en une seule requête. */
  tribes: ReadonlyMap<string, string[]>;
  meta: ReadonlyMap<string, SourceMetadata>;
}

/** Résultats bruts des sources avant union dédupliquée. */
export interface SourceSets {
  fof: Map<string, { mutualCount: number; firstMutualId: string }>;
  tribe: string[];
  pool: string[];
  newcomer: string[];
  nearby: Map<string, number>;
  event: Map<string, number>;
  exploration: string[];
}
