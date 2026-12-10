/** Baseline des poids Follow/Following (docs/FOLLOWS_ALGORITHM.md), calibrable. */
export const WEIGHTS = {
  interest: 0.20, culture: 0.15, language: 0.15, community: 0.12, graph: 0.10,
  geo: 0.10, activity: 0.08, communication: 0.05, completeness: 0.05,
} as const;

/** Saturation des amis communs : 1 - exp(-k * min(n, cap)). */
export const K_SATURATION = 0.4;
export const SATURATION_CAP = 20;
/** Affinité de distance : exp(-d / tau), dans un rayon de 50 km. */
export const TAU_GEO = 25;
/** Popularité logarithmique plafonnée à log1p(10000). */
export const POP_CAP = 10000;
/** Activité : demi-vie 30 jours, saturation des RSVP partagés. */
export const RECENCY_HALF_LIFE_DAYS = 30;
export const EVENT_SATURATION = 0.8;
export const EVENT_CAP = 5;

/** Rerank : MMR, slots d'exploration réservés, plafonds de diversité. */
export const MMR_LAMBDA = 0.75;
export const SERENDIPITY_SLOTS = 2;
export const MIN_SERENDIPITY_SCORE = 0.2;
export const CAPS = { sameCity: 3, unknownCity: 6, sameTopTribe: 4, sameConnector: 8 } as const;
export const NEW_ACCOUNT_DAYS = 30;
export const TOP_N = 20;

/** Cache Redis : aside court à la demande, préchauffage nocturne (24 h). */
export const SUGGESTION_CACHE_PREFIX = 'follows:suggestions:v2:';
export const TTL_ON_DEMAND_SECONDS = 900;
export const TTL_CRON_WARM_SECONDS = 86400;

/** Toujours borné : aucune requête, aucun classement, ne travaille sur une table entière. */
export const LIMITS = {
  viewerFollows: 200, fofRows: 500, fofCandidates: 200, newcomers: 30, sharedTribes: 100,
  pool: 300, poolRanked: 100, nearbyRows: 100, nearbyKept: 50, events: 50, exploration: 20,
  union: 300, mutualUsernames: 200,
} as const;
