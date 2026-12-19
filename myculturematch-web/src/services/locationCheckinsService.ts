import { api } from './api';

/** Contrat #147 : audience d'un check-in, portée par le serveur et jamais devinée côté client. */
export type CheckinVisibility = 'none' | 'close_friends' | 'mutual_friends';

export const CHECKIN_NOTE_MAX = 100;

/** Libellés exacts de l'UI Maps : jamais « Tout le monde ». */
export const CHECKIN_VISIBILITY_LABELS: Record<CheckinVisibility, string> = {
  none: 'Personne',
  close_friends: 'Amis proches',
  mutual_friends: 'Tous mes amis',
};

export interface LocationCheckin {
  userId: string;
  name: string;
  username: string;
  avatar: string | null;
  note: string | null;
  latitude: number;
  longitude: number;
  /** Présent seulement pour son propre check-in ; null/absent pour autrui. */
  visibility: CheckinVisibility | null;
  expiresAt: string;
  updatedAt: string;
  isCloseFriendsOnly?: boolean;
}

export interface CloseFriendEntry { userId: string; name: string; username: string; avatar: string | null; isCloseFriend: boolean; }

export interface CheckinPublishInput {
  latitude: number;
  longitude: number;
  note: string | null;
  visibility: CheckinVisibility;
  /** Durée choisie de la position en minutes ; défaut serveur 1440 (24 h). La note expire toujours à 24 h. */
  durationMinutes?: number;
}

/**
 * Check-ins volontaires : aucune écriture ici hormis la publication confirmée et le retrait explicite.
 * Le serveur arrondit les coordonnées, applique la durée choisie (défaut 24 h) et expire la note à 24 h.
 */
export const locationCheckinsService = {
  async list(latitude: number, longitude: number, radiusKm = 25): Promise<LocationCheckin[]> {
    const { checkins } = await api.get<{ checkins: LocationCheckin[] }>(
      `/api/location/checkins?lat=${latitude}&lon=${longitude}&radiusKm=${radiusKm}`,
    );
    return checkins ?? [];
  },

  async me(): Promise<LocationCheckin | null> {
    const { checkin } = await api.get<{ checkin: LocationCheckin | null }>('/api/location/checkins/me');
    return checkin ?? null;
  },

  async publish(input: CheckinPublishInput): Promise<LocationCheckin> {
    return api.post<LocationCheckin>('/api/location/checkins', input);
  },

  async remove(): Promise<boolean> {
    const { deleted } = await api.delete<{ deleted: boolean }>('/api/location/checkins/me');
    return Boolean(deleted);
  },

  async listCloseFriends(q?: string): Promise<CloseFriendEntry[]> {
    return api.get<CloseFriendEntry[]>(`/api/location/close-friends${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  },

  async addCloseFriend(memberId: string): Promise<{ memberId: string; isCloseFriend: boolean }> {
    return api.put<{ memberId: string; isCloseFriend: boolean }>(`/api/location/close-friends/${memberId}`, {});
  },

  async removeCloseFriend(memberId: string): Promise<{ memberId: string; isCloseFriend: boolean }> {
    return api.delete<{ memberId: string; isCloseFriend: boolean }>(`/api/location/close-friends/${memberId}`);
  },
};
