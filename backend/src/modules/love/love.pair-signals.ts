/** Formules pures des signaux de paire préchargés (grilles W10/W4 inchangées). */
import type { PairContext } from './love.types';

export const EMPTY_PAIR_CONTEXT: PairContext = { comm: null, novelty: null };

/** Nouveauté : 3 expositions suffisent à considérer le candidat comme déjà proposé. */
export const NOVELTY_SATURATION = 3;

/**
 * S_novelty = 1 − min(expositions, 3) / 3, bornée [0,1].
 * 0 exposition = jamais proposé ⇒ 1 ; 3+ expositions ⇒ 0. Entrée invalide ⇒ null.
 */
export function noveltyScore(exposures: number): number | null {
  if (!Number.isFinite(exposures) || exposures < 0) return null;
  return Math.max(0, 1 - Math.min(exposures, NOVELTY_SATURATION) / NOVELTY_SATURATION);
}
