import { createHash } from 'node:crypto';

/** 256 bits d'entropie côté serveur ; seule l'empreinte SHA-256 est persistée. */
export function hashShareToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** DTO public minimal : ni email, ni username, ni profil complet, ni identifiant interne. */
export interface SharedLinkDto {
  owner: { displayName: string; avatar: string | null };
  note: string | null;
  latitude: number;
  longitude: number;
  expiresAt: string;
}

/** Métadonnées de révocation : aucun token ni coordonnée dans la liste du propriétaire. */
export interface SharedLinkSummary {
  id: string;
  note: string | null;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}
