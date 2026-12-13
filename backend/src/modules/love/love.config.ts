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

/** Contexte déclaré souple : situation croisée jamais éliminatoire, proximité de résidence déclarée. */
export const SITUATION_CROSS = 0.35;
export const RESIDENCE_PROXIMITY = {
  city: 1, cityNoCountry: 0.75, region: 0.75, country: 0.5, differentCountry: 0.25,
} as const;
export const CONTEXT_EXPLAIN_THRESHOLD = 0.75;

/** Paires de tension : seul rejet dur sur valeurs (arbitrage C7, désactivable). */
export const VALUE_CONFLICTS: ReadonlyArray<readonly [string, string]> = [
  ['fidelity', 'freedom'], ['stability', 'adventure'], ['family', 'independence'],
];
export const VALUES_HARD_ENABLED = true;

export const RETRIEVAL_SQL_LIMIT = 200;
export const RETRIEVAL_OVERFETCH = 100; // A6 : SQL LIMIT 300 avant exclusions
/** Fenêtre bornée lue par index PK avant tri md5 en mémoire (#363) : coût indépendant de la taille de la base. */
export const RETRIEVAL_WINDOW = (RETRIEVAL_SQL_LIMIT + RETRIEVAL_OVERFETCH) * 3;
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
  values: 0.5, goal: 0.5, interests: 0.3, language: 1, distance: 0.7, context: CONTEXT_EXPLAIN_THRESHOLD,
} as const;

export const CULTURAL_TAGS: ReadonlySet<string> = new Set([
  'culture', 'languages', 'travel', 'cooking', 'music', 'art', 'cinema', 'reading',
]);

/** Version de politique tracée dans love_events (instrumentation contrefactuelle). */
export const POLICY_VERSION = 'love-v2-1';

/**
 * Astrologie optionnelle (07) : seul usage autorisé = affinité séparée + au plus ce poids
 * dans le score scientifique, et seulement si les deux personnes ont activé l'opt-in.
 */
export const ASTRO_WEIGHT = 0.03;
export const ASTRO_ASPECTS = [
  { angle: 0, orb: 8, harmony: 0.85 },
  { angle: 60, orb: 4, harmony: 0.8 },
  { angle: 90, orb: 6, harmony: 0.4 },
  { angle: 120, orb: 6, harmony: 0.95 },
  { angle: 180, orb: 8, harmony: 0.35 },
] as const;
export const ASTRO_SYN_W = {
  sunMoon: 0.18, venusMars: 0.16, sunSun: 0.12, moonMoon: 0.1, mercury: 0.1,
  venusVenus: 0.06, marsMars: 0.06, jupiterSaturn: 0.08, houses: 0.07, aspects: 0.07,
} as const;
