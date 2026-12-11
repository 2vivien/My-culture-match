import { describe, expect, it } from 'vitest';
import { isPositionFresh, POSITION_FRESHNESS_MS } from '../../../src/modules/location/location.policy';

const NOW = new Date('2026-06-01T12:00:00.000Z');
const at = (ms: number) => new Date(NOW.getTime() + ms);

describe('isPositionFresh — seuil unique de fraîcheur', () => {
  it('seuil explicite de 5 minutes', () => {
    expect(POSITION_FRESHNESS_MS).toBe(5 * 60 * 1000);
  });

  it('frais pile au seuil, périmé une milliseconde après', () => {
    expect(isPositionFresh(at(-POSITION_FRESHNESS_MS), NOW)).toBe(true);
    expect(isPositionFresh(at(-POSITION_FRESHNESS_MS - 1), NOW)).toBe(false);
    expect(isPositionFresh(NOW, NOW)).toBe(true);
  });

  it('accepte une chaîne ISO date, refuse une chaîne invalide', () => {
    expect(isPositionFresh(at(-60_000).toISOString(), NOW)).toBe(true);
    expect(isPositionFresh('pas-une-date', NOW)).toBe(false);
  });

  it('null, undefined et date invalide sont refusés (fail-closed)', () => {
    expect(isPositionFresh(null, NOW)).toBe(false);
    expect(isPositionFresh(undefined, NOW)).toBe(false);
    expect(isPositionFresh(new Date(Number.NaN), NOW)).toBe(false);
    expect(isPositionFresh(at(-1), new Date(Number.NaN))).toBe(false);
  });

  it('futur dans la tolérance d’horloge accepté, futur aberrant refusé', () => {
    expect(isPositionFresh(at(60_000), NOW)).toBe(true);
    expect(isPositionFresh(at(60_001), NOW)).toBe(false);
    expect(isPositionFresh(at(3_600_000), NOW)).toBe(false);
  });
});
