import type { HealthMetricName } from './health';

/**
 * Seuils locaux du batch nightly : uniquement des signaux de risque réellement
 * mesurés. Les ratios sont bornés dans [0, 1], les compteurs sont des entiers
 * >= 0. `completedProfilesCount` et `mutualMatchesCount` n'ont pas de seuil
 * haut : une valeur élevée n'est pas un risque. Aucune métrique absente
 * (L02/L04/L07/L10/L12) n'est inventée ici.
 */
export const HEALTH_ALERT_THRESHOLDS = {
  flaggedAllPostsRatio: 0.1,
  flaggedWeeklyRatio: 0.15,
  reportsWeeklyRatio: 0.05,
  openReportsCount: 50,
} as const satisfies Partial<Record<HealthMetricName, number>>;

export interface HealthBreach {
  metric: HealthMetricName;
  value: number;
  threshold: number;
}

/** Dépassements détectés sur les seules métriques calculées par `health.ts`. */
export function findHealthBreaches(metrics: Partial<Record<HealthMetricName, number>>): HealthBreach[] {
  const breaches: HealthBreach[] = [];
  const rules = Object.entries(HEALTH_ALERT_THRESHOLDS) as Array<[HealthMetricName, number]>;
  for (const [metric, threshold] of rules) {
    const value = metrics[metric];
    if (typeof value === 'number' && Number.isFinite(value) && value > threshold) {
      breaches.push({ metric, value, threshold });
    }
  }
  return breaches;
}
