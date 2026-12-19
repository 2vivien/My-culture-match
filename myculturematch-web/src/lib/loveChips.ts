/** « 12 km » / « Moins de 1 km » ; null si distance inconnue (position non partagée). */
export const formatLoveDistance = (distanceKm?: number | null): string | null => {
  if (distanceKm == null || !Number.isFinite(distanceKm)) return null;
  return distanceKm < 1 ? 'Moins de 1 km' : `${Math.round(distanceKm)} km`;
};

export const chipLabels = (criteria: Record<string, unknown>): string[] => {
  const chips: string[] = [];
  if (typeof criteria.ageMin === 'number' || typeof criteria.ageMax === 'number') chips.push(`${criteria.ageMin ?? 18} - ${criteria.ageMax ?? 100} ans`);
  if (Array.isArray(criteria.genders)) chips.push(criteria.genders.includes('female') ? 'Femme' : criteria.genders.includes('male') ? 'Homme' : 'Non-binaire');
  if (criteria.relationshipGoal === 'serious') chips.push('Relation sérieuse');
  if (criteria.relationshipGoal === 'casual') chips.push('Sans engagement');
  if (criteria.distanceKm) chips.push(`À moins de ${criteria.distanceKm} km`);
  if (Array.isArray(criteria.keywords)) chips.push(...criteria.keywords.slice(0, 5).map(String));
  return [...new Set(chips)];
};
