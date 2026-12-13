/** Formules pures des signaux de paire préchargés (grilles W10/W4 inchangées). */
import type { PairContext } from './love.types';

export const EMPTY_PAIR_CONTEXT: PairContext = { comm: null, novelty: null };

/** Trois échanges réciproques suffisent à saturer la composante communication. */
export const COMM_SATURATION = 3;

export interface MessageCountRow { candidateId: string; senderId: string; count: number }
export interface ExchangeCounts { outgoing: number; incoming: number }

/**
 * S_communication = min(1, min(échanges sortants, échanges entrants) / 3).
 * Unidirectionnel ⇒ 0 (échange réellement réciproque absent) ; aucune conversation ⇒ null
 * (dimension indisponible, poids renormalisé). Aucune valeur inventée.
 */
export function commScore(outgoing: number, incoming: number): number | null {
  if (!Number.isFinite(outgoing) || !Number.isFinite(incoming) || outgoing < 0 || incoming < 0) return null;
  if (outgoing === 0 && incoming === 0) return null;
  return Math.min(1, Math.min(outgoing, incoming) / COMM_SATURATION);
}

/** Agrégation pure des messages d'une conversation 1:1 vers des compteurs par candidat. */
export function exchangesByCandidate(
  rows: readonly MessageCountRow[], viewerId: string,
): Map<string, ExchangeCounts> {
  const result = new Map<string, ExchangeCounts>();
  for (const row of rows) {
    const counts = result.get(row.candidateId) ?? { outgoing: 0, incoming: 0 };
    if (row.senderId === viewerId) counts.outgoing += row.count;
    else counts.incoming += row.count;
    result.set(row.candidateId, counts);
  }
  return result;
}

/** Nouveauté : 3 expositions suffisent à considérer le candidat comme déjà proposé. */
export const NOVELTY_SATURATION = 3;

/**
 * Une exposition = une personne renvoyée par le moteur dans une sélection exécutée (#350-a :
 * matching_snapshot_items) ; `impression` ne désigne plus que l'historique figé de love_events.
 */
export const EXPOSURE_EVENT_TYPE = 'impression' as const;

/**
 * S_novelty = 1 − min(expositions, 3) / 3, bornée [0,1].
 * 0 exposition = jamais proposé ⇒ 1 ; 3+ expositions ⇒ 0. Entrée invalide ⇒ null.
 */
export function noveltyScore(exposures: number): number | null {
  if (!Number.isFinite(exposures) || exposures < 0) return null;
  return Math.max(0, 1 - Math.min(exposures, NOVELTY_SATURATION) / NOVELTY_SATURATION);
}
