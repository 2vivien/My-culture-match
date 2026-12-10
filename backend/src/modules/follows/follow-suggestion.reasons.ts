import { isAbsent, type SafeProfile, type Signals, type Term } from './follow-suggestion.types';

const present = (value: Term): boolean => !isAbsent(value) && Number.isFinite(value) && value >= 0.2;

/**
 * Explications dérivées UNIQUEMENT des features utilisées par le score.
 * Aucune raison de pays si `countryVisibility` le masque, jamais de distance affichée,
 * jamais de raison issue d'un champ non scoré (ex. `createdAt`).
 */
export function buildReasons(candidate: SafeProfile, signals: Signals): string[] {
  const reasons: string[] = [];
  if (signals.mutualCount >= 1) {
    reasons.push(candidate.mutualUsername ? `Suivi(e) par @${candidate.mutualUsername}` : 'Amis en commun');
  }
  if (signals.sharedValues > 0 && present(signals.interest)) reasons.push('Intérêts communs');
  if (signals.sharedLanguages > 0 && present(signals.language)) reasons.push('Même langue');
  if (signals.sharedTribes > 0 && present(signals.community)) reasons.push('Communauté partagée');
  if (present(signals.country)) reasons.push('Même pays');
  if (candidate.sharedRsvpCount >= 1 && present(signals.activity)) reasons.push('Même événement');
  if (present(signals.geo)) reasons.push('À proximité');
  return reasons.slice(0, 2);
}
