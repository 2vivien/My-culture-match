import { AppError } from '../../shared/utils/AppError';
import { APPEAL_DECISIONS, type AppealDecision } from './safety.schemas';

export type { AppealDecision } from './safety.schemas';

/** Un appel n'est résoluble que depuis son statut initial 'open'. */
export function canResolveAppeal(status: string): boolean {
  return status === 'open';
}

/**
 * Transition autorisée : 'open' -> 'upheld' | 'overturned'.
 * Tout état terminal (ou statut inattendu) est rejeté en 409 : la résolution
 * ne réécrit jamais une décision déjà prise, ni le contenu modéré.
 */
export function assertAppealTransition(current: string, decision: AppealDecision): void {
  if (!canResolveAppeal(current) || !APPEAL_DECISIONS.includes(decision)) {
    throw AppError.conflict('Cet appel est déjà résolu ou la décision est invalide', 'APPEAL_ALREADY_RESOLVED');
  }
}
