import { shouldHideLocation } from '../location/location.policy';
import type { ViewerFeatures } from '../recommendation/community/community.types';

export interface JoinedTopicRow { topic: string | null; joinedAt: Date }
export interface ViewerSignalRows {
  joinedTopics: readonly JoinedTopicRow[];
  hasActiveFollow: boolean;
  locationSettings: { ghostMode: boolean; expiresAt: Date | null } | null;
}

/**
 * Mapping pur des signaux communauté réels vers le contexte viewer.
 * Flag OFF (ou lignes absentes) : `base` est renvoyé intact — le contrat legacy ne change pas.
 * Aucune requête ici : l'appelant charge les lignes uniquement quand le flag est actif.
 */
export function resolveViewerFeatures(
  enabled: boolean,
  base: ViewerFeatures,
  rows: ViewerSignalRows | null,
  sharingEnabled: boolean,
  now = Date.now(),
): ViewerFeatures {
  if (!enabled || !rows) return base;
  const settings = rows.locationSettings;
  return {
    ...base,
    joinedTopics: rows.joinedTopics.map((j) => ({ token: j.topic ?? '', ageDays: (now - j.joinedAt.getTime()) / 864e5 })),
    hasFollows: rows.hasActiveFollow,
    locationConsent: !shouldHideLocation({
      sharingEnabled: Boolean(sharingEnabled),
      ghostMode: settings?.ghostMode ?? false,
      expiresAt: settings?.expiresAt ?? null,
    }, now),
  };
}
