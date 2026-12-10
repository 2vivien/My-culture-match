/** Les 11 situations amoureuses proposées à l'inscription et sur le profil. */
export const RELATIONSHIP_STATUS_OPTIONS = [
  { id: 'celibataire', label: 'Célibataire' },
  { id: 'en_couple', label: 'En couple' },
  { id: 'fiance', label: 'Fiancé(e)' },
  { id: 'marie', label: 'Marié(e)' },
  { id: 'union_civile', label: 'En union civile' },
  { id: 'concubinage', label: 'En concubinage' },
  { id: 'union_libre', label: 'En union libre' },
  { id: 'complique', label: 'C’est compliqué' },
  { id: 'separe', label: 'Séparé(e)' },
  { id: 'divorce', label: 'Divorcé(e)' },
  { id: 'veuf', label: 'Veuf / Veuve' },
] as const;

export type RelationshipStatusId = (typeof RELATIONSHIP_STATUS_OPTIONS)[number]['id'];

export function relationshipStatusLabel(value?: string | null): string {
  if (!value) return '';
  return RELATIONSHIP_STATUS_OPTIONS.find((option) => option.id === value)?.label ?? value;
}
