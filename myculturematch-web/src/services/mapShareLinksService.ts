import { api, ApiError } from './api';

/**
 * #342 — liens privés de partage de point.
 * Contrat backend figé : la création ne touche jamais le check-in ni son audience.
 */

export const SHARE_LINK_NOTE_MAX = 60;
export const SHARE_LINK_DEFAULT_DURATION_MINUTES = 120;

/** Durées proposées à la création (le serveur borne la valeur à 15..1440). */
export const SHARE_LINK_DURATION_OPTIONS = [
  { minutes: 15, label: '15 min' },
  { minutes: 120, label: '2 h' },
  { minutes: 480, label: '8 h' },
  { minutes: 1440, label: '24 h' },
] as const;

export interface CreateMapShareLinkInput {
  latitude: number;
  longitude: number;
  note?: string | null;
  durationMinutes?: number;
}

/** Le token brut n'apparaît que dans cette réponse, jamais dans la liste. */
export interface MapShareLinkCreated {
  id: string;
  token: string;
  expiresAt: string;
}

export interface MapShareLinkSummary {
  id: string;
  note: string | null;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

/** Réponse publique minimale : ni email, ni username, ni profil complet. */
export interface PublicMapShareLink {
  owner: { displayName: string; avatar: string | null };
  note: string | null;
  latitude: number;
  longitude: number;
  expiresAt: string;
}

export const mapShareLinksService = {
  async create(input: CreateMapShareLinkInput): Promise<MapShareLinkCreated> {
    return api.post<MapShareLinkCreated>('/api/map/share-links', input);
  },

  async list(): Promise<MapShareLinkSummary[]> {
    const links = await api.get<MapShareLinkSummary[]>('/api/map/share-links');
    return Array.isArray(links) ? links : [];
  },

  async revoke(id: string): Promise<void> {
    await api.delete(`/api/map/share-links/${encodeURIComponent(id)}`);
  },

  /**
   * Consultation publique : requête dédiée, sans auth, sans cookie et sans referrer.
   * Aucun token n'est journalisé ni envoyé à un service tiers.
   */
  async fetchPublic(token: string): Promise<PublicMapShareLink> {
    const res = await fetch(`/api/map/share/${encodeURIComponent(token)}`, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      // Message volontairement uniforme : inconnu / expiré / révoqué sont indistinguables.
      throw new ApiError(res.status, 'SHARE_LINK_UNAVAILABLE', 'Lien indisponible.');
    }
    return (await res.json()) as PublicMapShareLink;
  },
};
