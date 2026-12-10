/**
 * Configuration pure du moteur Love V2 (spec « FIN SPEC LOVE » §4 + amendement A6).
 * Aucune env, aucune DB : tous les nombres sont ici, jamais dispersés dans le code.
 */

/** Grille autoritaire du score global — docs/love-algorithm/02 §10 (somme = 1). */
export const W10 = {
  recip: 0.32, values: 0.22, goal: 0.14, comm: 0.10,
  interests: 0.08, culture: 0.06, distance: 0.04, novelty: 0.04,
} as const;

/** Grille du score directionnel — docs/love-algorithm/02 §4 (somme = 1). */
export const W4 = {
  values: 0.24, goal: 0.18, comm: 0.14, interests: 0.14,
  culture: 0.10, lifestyle: 0.08, distance: 0.07, novelty: 0.05,
} as const;

export const BETA = 6;
export const S_PRIOR = 0.5;
export const CAL_A = 8;
export const CAL_B = -4;
export const W_HARD = 2;
export const SCORE_UI_MAX = 97;

export const GOAL_SAME = 1;
export const GOAL_OPEN = 0.5;
export const GOAL_CROSS = 0.25;
export const GOAL_INTERCULTURAL = 0.1;
export const LANG_NO_SHARE = 0.5;

/** Paires de tension : seul rejet dur sur valeurs (arbitrage C7, désactivable). */
export const VALUE_CONFLICTS: ReadonlyArray<readonly [string, string]> = [
  ['fidelity', 'freedom'], ['stability', 'adventure'], ['family', 'independence'],
];
export const VALUES_HARD_ENABLED = true;

export const RETRIEVAL_SQL_LIMIT = 200;
export const RETRIEVAL_OVERFETCH = 100; // A6 : SQL LIMIT 300 avant exclusions
export const SCORING_POOL_LIMIT = 200;
export const MAX_CANDIDATES = 50;
export const TOP_K = 4;

export const DISTANCE_KM = { city: 15, km25: 25, km50: 50, km100: 100 } as const;
export const R_EARTH = 6371;

export const CACHE_TTL = 3600;
export const PASS_TTL = 30 * 24 * 60 * 60;
export const SWIPED_TTL = 30 * 24 * 60 * 60;
export const LOVE_REQUEST_TTL_DAYS = 30;

export const LAMBDA_MMR_TOP4 = 0.75;
export const LAMBDA_MMR_TOP50 = 0.85;
export const MAX_PER_COUNTRY_TOP4 = 2;
export const MAX_PER_COUNTRY_TOP50 = 10;
export const MAX_PER_GOAL_TOP4 = 3;
export const EXPLORATION_PCT = 0;
export const UCB_C = 0.5;
export const LAMBDA_POP = 0;
export const EVENT_RETENTION_DAYS = 90;

/** Seuils d'affichage des raisons whitelistées (08§9) et nombre maximum. */
export const MAX_REASONS = 3;
export const EXPLAIN_THRESHOLDS = {
  values: 0.5, goal: 0.5, interests: 0.3, language: 1, distance: 0.7,
} as const;

export const CULTURAL_TAGS: ReadonlySet<string> = new Set([
  'culture', 'languages', 'travel', 'cooking', 'music', 'art', 'cinema', 'reading',
]);

/** Version de politique tracée dans love_events (instrumentation contrefactuelle). */
export const POLICY_VERSION = 'love-v2-1';
