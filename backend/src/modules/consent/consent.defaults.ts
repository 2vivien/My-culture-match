import type { ConsentSettings } from './consent.schema';

/** Valeurs par défaut de `consent_settings` — une seule source pour le service et le helper batché. */
export const DEFAULT_VISIBILITIES = {
  discoveryVisibility: 'everyone',
  requestVisibility: 'everyone',
  loveLikeVisibility: 'everyone',
  contactVisibility: 'friends',
  profileVisibility: 'everyone',
  photosVisibility: 'everyone',
  countryVisibility: 'everyone',
  relationshipStatusVisibility: 'everyone',
} as const satisfies Partial<Record<keyof ConsentSettings, string>>;
