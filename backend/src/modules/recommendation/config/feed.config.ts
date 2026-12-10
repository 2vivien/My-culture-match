/** Budgets V1.5 du feed (ADR-008) — aucun flag : source unique = env. */
export const FEED_SOURCES = ['following', 'celebrity', 'tribes', 'topics', 'trending'] as const;
export type FeedSource = (typeof FEED_SOURCES)[number];

export interface FeedConfig {
  readonly caps: Record<FeedSource, number>;
  readonly total: number;
  readonly windowDays: number;
  readonly trendingHours: number;
  readonly cacheTtlMinutes: number;
  readonly formatQuotaRatio: number;
}

export const DEFAULT_FEED_CONFIG: FeedConfig = {
  caps: { following: 120, celebrity: 50, tribes: 60, topics: 50, trending: 20 },
  total: 300,
  windowDays: 7,
  trendingHours: 24,
  cacheTtlMinutes: 15,
  formatQuotaRatio: 0.4,
};
