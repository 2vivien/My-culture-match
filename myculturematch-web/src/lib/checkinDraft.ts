/** Validation pure de l'aperçu de check-in : aucun appel réseau, aucun GPS déclenché ici. */
import { GEO_MESSAGES, type GeoProblem } from '@/src/lib/mapState';
import {
  CHECKIN_NOTE_MAX,
  type CheckinVisibility,
} from '@/src/services/locationCheckinsService';

export type CheckinGeoProblem = GeoProblem | 'inaccurate' | 'stale' | 'invalid';

export const CHECKIN_MAX_ACCURACY_M = 500;
export const CHECKIN_MAX_AGE_MS = 60_000;

export const CHECKIN_GEO_MESSAGES: Record<CheckinGeoProblem, { title: string; hint: string }> = {
  ...GEO_MESSAGES,
  inaccurate: {
    title: 'Position trop imprécise',
    hint: 'Le signal est trop flou pour publier un point fiable. Réessaie ou place le point manuellement sur la carte.',
  },
  stale: {
    title: 'Position trop ancienne',
    hint: 'La position renvoyée par l’appareil est trop vieille. Réessaie ou place le point manuellement sur la carte.',
  },
  invalid: {
    title: 'Position invalide',
    hint: 'L’appareil n’a pas fourni de coordonnées exploitables. Place le point manuellement sur la carte.',
  },
};

interface PositionLike {
  coords: { latitude: number; longitude: number; accuracy: number };
  timestamp: number;
}

export interface CheckinPoint {
  lat: number;
  lon: number;
}

export interface CheckinDraft {
  point: CheckinPoint | null;
  note: string | null;
  visibility: CheckinVisibility;
}

/** Contrôle l'âge et la précision d'une position GPS ponctuelle avant d'ouvrir l'aperçu. */
export function inspectGpsPosition(position: PositionLike | null | undefined, now = Date.now()): CheckinGeoProblem | null {
  if (typeof navigator !== 'undefined' && !('geolocation' in navigator)) return 'unsupported';
  if (!position) return 'invalid';
  const { latitude, longitude, accuracy } = position.coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return 'invalid';
  if (!Number.isFinite(accuracy) || accuracy > CHECKIN_MAX_ACCURACY_M) return 'inaccurate';
  const age = now - position.timestamp;
  if (!Number.isFinite(position.timestamp) || age > CHECKIN_MAX_AGE_MS || age < -CHECKIN_MAX_AGE_MS) return 'stale';
  return null;
}

export function normalizeCheckinNote(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.length > CHECKIN_NOTE_MAX ? trimmed.slice(0, CHECKIN_NOTE_MAX) : trimmed;
}

/** Dernier garde-fou avant publication : renvoie un message ou null si l'aperçu est valide. */
export function validateCheckinDraft(draft: CheckinDraft): string | null {
  const { point, note, visibility } = draft;
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon) || Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180) {
    return 'Choisis un point sur la carte ou utilise ta position actuelle.';
  }
  if (note !== null && note.length > CHECKIN_NOTE_MAX) return `Le mot fait au plus ${CHECKIN_NOTE_MAX} caractères.`;
  if (visibility !== 'none' && visibility !== 'close_friends' && visibility !== 'mutual_friends') {
    return 'Choisis une audience valide.';
  }
  return null;
}

/** Temps restant affiché sur la fiche et le marqueur ; le serveur reste la source de l'expiration. */
export function checkinRemainingLabel(expiresAt: string, now = Date.now()): string {
  const ms = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return 'Expiré';
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `Expire dans ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Expire dans ${hours} h`;
  return `Encore ${Math.ceil(hours / 24)} j`;
}
