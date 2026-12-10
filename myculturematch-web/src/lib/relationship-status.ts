import { z } from 'zod';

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

/** Informations facultatives associées à une situation. */
export interface SituationDetails {
  partnerName?: string | null;
  partnerSince?: string | null;
  partnerId?: string | null;
  partnerHandle?: string | null;
}

export const situationDetailsSchema = z
  .object({
    partnerName: z.string().trim().max(80).nullable().optional(),
    partnerSince: z.string().trim().max(10).nullable().optional(),
    partnerId: z.string().trim().max(64).nullable().optional(),
    partnerHandle: z.string().trim().max(30).nullable().optional(),
  })
  .strict();

export function hasSituationDetails(details?: SituationDetails | null): boolean {
  return Boolean(
    details &&
      [details.partnerName, details.partnerSince, details.partnerId, details.partnerHandle].some(
        (value) => typeof value === 'string' && value.trim().length > 0,
      ),
  );
}

const PARTNER_STATUSES: readonly string[] = [
  'en_couple',
  'fiance',
  'marie',
  'union_civile',
  'concubinage',
  'union_libre',
];

const LINK_STATUSES: readonly string[] = ['complique'];

export function relationshipStatusLabel(value?: string | null): string {
  if (!value) return '';
  return RELATIONSHIP_STATUS_OPTIONS.find((option) => option.id === value)?.label ?? value;
}

export function situationNeedsPartner(value?: string | null): boolean {
  return PARTNER_STATUSES.includes(value ?? '');
}

export function situationAllowsLink(value?: string | null): boolean {
  return LINK_STATUSES.includes(value ?? '');
}

export function situationDetailsOf(
  user?: { situationDetails?: SituationDetails | null } | null
): SituationDetails {
  return user?.situationDetails ?? {};
}
