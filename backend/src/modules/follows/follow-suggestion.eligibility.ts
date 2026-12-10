import { MIN_AGE } from '../../shared/utils/age';
import { visibilityAllows, type RelationFlags } from '../consent/consent.policy';

export type Rejection =
  | 'self' | 'existing' | 'blocked' | 'dismissed' | 'banned'
  | 'discovery' | 'request' | 'profile' | 'age' | 'incomplete';

export interface EligibilityInput {
  viewerId: string;
  candidateId: string;
  viewerBanned: boolean;
  candidateBanned: boolean;
  existingPair: boolean;
  blocked: boolean;
  dismissed: boolean;
  candidateAge: number | null;
  profileCompleted: boolean;
  visibility: { discovery: string; request: string; profile: string };
  flags: RelationFlags;
}

export { toSafeFeatures } from './follow-suggestion.safe';

/**
 * Filtres durs, dans l'ordre imposé, AVANT tout score. La géographie n'est PAS un filtre dur :
 * elle neutralise seulement la dimension geo du score si elle n'est pas autorisée.
 */
export function hardReject(input: EligibilityInput): Rejection | null {
  if (input.candidateId === input.viewerId) return 'self';
  if (input.existingPair) return 'existing';
  if (input.blocked) return 'blocked';
  if (input.dismissed) return 'dismissed';
  if (input.viewerBanned || input.candidateBanned) return 'banned';
  if (!visibilityAllows(input.visibility.discovery, input.flags)) return 'discovery';
  if (!visibilityAllows(input.visibility.request, input.flags)) return 'request';
  if (!visibilityAllows(input.visibility.profile, input.flags)) return 'profile';
  // Âge inconnu = non éligible : seuil plateforme appliqué en fail-closed.
  if (input.candidateAge === null || input.candidateAge < MIN_AGE) return 'age';
  if (!input.profileCompleted) return 'incomplete';
  return null;
}
