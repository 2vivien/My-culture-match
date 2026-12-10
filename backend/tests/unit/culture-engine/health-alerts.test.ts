import { describe, it, expect } from 'vitest';
import {
  HEALTH_ALERT_THRESHOLDS,
  findHealthBreaches,
} from '../../../src/modules/culture-engine/health-alerts';

describe('alertes santé (métriques réelles uniquement)', () => {
  it('signale seulement les métriques mesurées strictement au-dessus du seuil', () => {
    const breaches = findHealthBreaches({
      flaggedAllPostsRatio: 0.2,
      flaggedWeeklyRatio: 0.15, // égal au seuil : pas d'alerte
      reportsWeeklyRatio: 0.01,
      openReportsCount: 51,
      completedProfilesCount: 10_000, // pas de seuil : pas d'alerte
    });
    expect(breaches.map((b) => b.metric)).toEqual(['flaggedAllPostsRatio', 'openReportsCount']);
    expect(breaches[0]).toMatchObject({ value: 0.2, threshold: 0.1 });
  });

  it('ignore valeurs absentes ou non finies et métriques non calculées', () => {
    expect(findHealthBreaches({})).toEqual([]);
    expect(findHealthBreaches({ flaggedWeeklyRatio: Number.NaN, openReportsCount: Number.POSITIVE_INFINITY })).toEqual([]);
    expect(Object.keys(HEALTH_ALERT_THRESHOLDS)).not.toContain('L07_addiction_index');
    expect(Object.keys(HEALTH_ALERT_THRESHOLDS)).not.toContain('completedProfilesCount');
    expect(Object.keys(HEALTH_ALERT_THRESHOLDS)).not.toContain('mutualMatchesCount');
  });
});
