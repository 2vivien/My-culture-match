import type { AgentProposal } from '@/src/services/agentService';
import type { OnboardingData } from '@/src/lib/onboarding.schemas';

/**
 * #349-b — Traduit une proposition de l'agent (vocabulaire de l'API) en valeur du formulaire.
 * `null` : la proposition n'a pas d'équivalent dans le formulaire, elle n'est pas préremplie.
 */
/**
 * Seulement les valeurs que le formulaire enregistre telles quelles (`onboarding.service.ts`) :
 * « Autre » s'enregistre « prefer-not-to-say ». Une proposition « non-binary » n'est donc pas
 * préremplie, sinon la personne accepterait une valeur et le profil en garderait une autre.
 */
const GENDER: Record<string, string> = { male: 'Homme', female: 'Femme', 'prefer-not-to-say': 'Autre' };
/** Idem : `dating` et `mentorship` n'ont pas d'équivalent dans le formulaire et ne sont pas préremplis. */
const INTENTION: Record<string, string> = { marriage: 'union', friendship: 'culture', networking: 'discover' };

export type ProposalPatch =
  | { field: 'gender' | 'intention'; value: string }
  | { field: 'languages'; value: string[] }
  | { field: 'roots.country'; value: string };

export function proposalToPatch(p: AgentProposal): ProposalPatch | null {
  if (p.field === 'gender' && typeof p.value === 'string' && GENDER[p.value]) return { field: 'gender', value: GENDER[p.value]! };
  if (p.field === 'intention' && typeof p.value === 'string' && INTENTION[p.value]) return { field: 'intention', value: INTENTION[p.value]! };
  if (p.field === 'languages' && Array.isArray(p.value)) return { field: 'languages', value: p.value.map(String).slice(0, 5) };
  if (p.field === 'rootsCountry' && typeof p.value === 'string') return { field: 'roots.country', value: p.value };
  return null;
}

/** Valeur actuelle du formulaire pour ce champ (pour ne jamais écraser une saisie). */
export function currentValue(data: OnboardingData, field: ProposalPatch['field']): string | string[] {
  return field === 'roots.country' ? data.roots.country : data[field];
}

export const isEmpty = (v: string | string[]) => (Array.isArray(v) ? v.length === 0 : v.trim() === '');

export const PROPOSAL_LABELS: Record<AgentProposal['field'], string> = {
  gender: 'Genre', intention: 'Intention', languages: 'Langues', rootsCountry: 'Pays d’origine',
};
