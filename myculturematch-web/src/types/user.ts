import type { SituationDetails } from '@/src/lib/relationship-status';

export interface CurrentUser {
  id: string;
  name: string;
  username: string;
  avatar: string;
  /** Bannière de profil (URL publique MinIO). */
  banner?: string | null;
  locale: string;
  level: number;
  glow: 'orange' | 'red' | 'blue' | 'turquoise' | 'violet';
  tribes: string[];
  postsCount: number;
  culturesCount: number;
  tribesCount: number;
  location: string;
  country: string;
  bio?: string | null;
  age?: number | null;
  birthdate?: string | null;
  /** Données déjà renseignées à l'onboarding : jamais perdues à l'affichage. */
  gender?: string | null;
  region?: string | null;
  village?: string | null;
  languages?: string[] | null;
  seeking?: string | null;
  intention?: string | null;
  ethnicity?: string | null;
  socialLinks?: Record<string, string> | null;
  /** Résidence estimée (IP) ou déclarée, distincte des origines. */
  residenceCountry?: string | null;
  residenceRegion?: string | null;
  residenceCity?: string | null;
  residenceSource?: string | null;
  /** Origines déclarées, distinctes de la résidence. */
  roots?: Record<string, unknown> | null;
  /** Détails de complétion du profil, persistés côté API. */
  occupation?: { domain?: string; title?: string } | null;
  values?: string[] | null;
  preference?: string | null;
  diaspora?: string | null;
  familyQuiz?: string | null;
  situation?: string | null;
  /** Détails facultatifs : nom du partenaire, date de début, profil lié. */
  situationDetails?: SituationDetails | null;
  criteria?: string[] | null;
  followersCount?: number;
  followingCount?: number;
  role?: string;
}

export type ProfileTitle = 'Explorateur' | 'Voyageur' | 'Gardien' | 'Sage' | 'Ancêtre';

export function getProfileTitle(level: number): ProfileTitle {
  if (level <= 10) return 'Explorateur';
  if (level <= 20) return 'Voyageur';
  if (level <= 40) return 'Gardien';
  if (level <= 70) return 'Sage';
  return 'Ancêtre';
}
