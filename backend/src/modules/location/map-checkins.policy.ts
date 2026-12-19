import type { CheckinVisibility } from './location.schema';

/** Ligne SQL minimum : jamais d'autres champs profil/settings du propriétaire. */
export interface CheckinRow {
  userId: string;
  name: string;
  username: string;
  avatar: string | null;
  note: string | null;
  noteExpiresAt?: Date | null;
  latitude: number;
  longitude: number;
  visibility: string;
  expiresAt: Date;
  updatedAt: Date;
}

/** `visibility` vaut null pour un tiers : le réglage interne n'est jamais exposé. */
export interface CheckinDto {
  userId: string;
  name: string;
  username: string;
  avatar: string | null;
  note: string | null;
  latitude: number;
  longitude: number;
  expiresAt: string;
  updatedAt: string;
  visibility: CheckinVisibility | null;
  isCloseFriendsOnly: boolean;
}

export interface CheckinGates {
  /** Abonnements acceptés réciproques du viewer. */
  friendIds: Set<string>;
  /** Blocages dans les deux sens. */
  blockedIds: Set<string>;
  /** Propriétaires dont la close_friends contient le viewer. */
  audienceOwnerIds: Set<string>;
}

/**
 * Ordre d'évaluation : self (aucune gate), puis none, Follow mutuel, blocage, enfin audience
 * close_friends. L'expiration est toujours filtrée en SQL en amont, et revérifiée ici.
 */
export function checkinVisible(viewerId: string, row: CheckinRow, gates: CheckinGates): boolean {
  if (row.expiresAt.getTime() <= Date.now()) return false;
  if (row.userId === viewerId) return true;
  if (row.visibility === 'none') return false;
  if (!gates.friendIds.has(row.userId) || gates.blockedIds.has(row.userId)) return false;
  if (row.visibility === 'close_friends' && !gates.audienceOwnerIds.has(row.userId)) return false;
  return true;
}

export function toCheckinDto(row: CheckinRow, viewerId: string): CheckinDto {
  return {
    userId: row.userId,
    name: row.name,
    username: row.username,
    avatar: row.avatar,
    note: row.noteExpiresAt && new Date(row.noteExpiresAt).getTime() <= Date.now() ? null : row.note,
    latitude: row.latitude,
    longitude: row.longitude,
    expiresAt: row.expiresAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    visibility: row.userId === viewerId ? (row.visibility as CheckinVisibility) : null,
    isCloseFriendsOnly: row.visibility === 'close_friends',
  };
}
