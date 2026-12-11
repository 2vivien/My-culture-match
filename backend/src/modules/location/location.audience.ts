import { AppError } from '../../shared/utils/AppError';
import type { AudienceMode } from './location.schema';

/** Taille maximale d'une liste d'audience (identique à la limite historique de l'API). */
export const AUDIENCE_MAX = 200;

/**
 * Liste à persister pour un mode donné, dédupliquée et bornée.
 * Passer au mode `default` vide VOLONTAIREMENT la liste : aucun ancien choix ne doit réapparaître
 * si l'utilisateur réactive plus tard un mode à liste (décision produit, issue #339).
 */
export function normalizeAudienceIds(mode: AudienceMode, userIds: string[] | undefined, selfId: string): string[] {
  if (mode === 'default') return [];
  const ids = [...new Set((userIds ?? []).filter((id) => typeof id === 'string' && id.length > 0 && id !== selfId))];
  if (ids.length > AUDIENCE_MAX) throw AppError.badRequest('Audience limitée à 200 personnes', 'AUDIENCE_TOO_LARGE');
  return ids;
}
