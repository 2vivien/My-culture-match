/** Gates de préférences dures, fonction pure (spec §3.2). Fail-closed sur âge et pays masqué. */
import type { LoveSearchCriteria } from './love.ai';
import { VALUE_CONFLICTS, VALUES_HARD_ENABLED } from './love.config';
import { normalized } from './love.features';
import { haversineKm } from './love.math';
import type { LoveFeatures } from './love.types';

export interface HardPrefRow {
  age: number | null;
  gender: string | null;
  country: string | null; // pays interne normalisé (moteur uniquement, jamais affiché)
  position: { latitude: number; longitude: number } | null;
}

export function respectsHardPreferences(
  viewer: LoveFeatures,
  row: HardPrefRow,
  candidateHardValues: string[],
  candidateRadiusKm: number | null,
  criteria?: LoveSearchCriteria,
): boolean {
  if (row.age === null || row.age < 18 || viewer.age === null || viewer.age < 18) return false;
  if (criteria?.ageMin !== undefined && row.age < criteria.ageMin) return false;
  if (criteria?.ageMax !== undefined && row.age > criteria.ageMax) return false;
  if (criteria?.genders?.length && !(criteria.genders as readonly string[]).includes(row.gender ?? '')) return false;
  if (criteria?.countries?.length && (!row.country || !criteria.countries.some((c) => normalized(c) === row.country))) return false;
  if (VALUES_HARD_ENABLED) {
    for (const [x, y] of VALUE_CONFLICTS) {
      const a = viewer.hardValues.includes(x) && candidateHardValues.includes(y);
      const b = viewer.hardValues.includes(y) && candidateHardValues.includes(x);
      if (a || b) return false;
    }
  }
  if (viewer.position && row.position) {
    const d = haversineKm(viewer.position.latitude, viewer.position.longitude, row.position.latitude, row.position.longitude);
    if (d === null) return false;
    if (viewer.radiusKm !== null && d > viewer.radiusKm) return false;
    if (candidateRadiusKm !== null && d > candidateRadiusKm) return false;
  }
  return true;
}
