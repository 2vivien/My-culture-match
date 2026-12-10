/** Contrat et helpers partagés de la conversation Love (inchangés). */
import { z } from 'zod';
import type { LoveSearchCriteria } from './love.ai';
import type { SensitiveCategory } from './love.guardrails';
import type { LoveSearchResult } from './love.types';

export const loveConversationSchema = z.object({
  messages: z.array(z.string().trim().min(1).max(1000)).min(1).max(12),
});

export type LoveConversationResult = {
  reply: string;
  phase: 'clarifying' | 'results';
  criteria: LoveSearchCriteria;
  missing: string[];
  remainingSearches: number;
  ignored: SensitiveCategory[];
  results?: LoveSearchResult[];
};

export function missingCriteria(criteria: LoveSearchCriteria): string[] {
  const missing: string[] = [];
  if (!criteria.genders?.length) missing.push('gender');
  if (criteria.ageMin === undefined && criteria.ageMax === undefined) missing.push('age');
  if (!criteria.relationshipGoal) missing.push('goal');
  return missing;
}

export function replyFor(missing: string[], hasResults: boolean): string {
  if (hasResults) return 'Voilà ma sélection. J’ai gardé seulement les 4 profils les plus pertinents selon tes critères et les règles de consentement.';
  if (missing[0] === 'gender') return 'D’accord. Tu recherches plutôt une femme, un homme, ou tu es ouvert aux deux ?';
  if (missing[0] === 'age') return 'Très bien. Tu as une tranche d’âge en tête, ou tu préfères que je laisse ce critère ouvert ?';
  if (missing[0] === 'goal') return 'Et côté relation, tu recherches plutôt quelque chose de sérieux, sans engagement, ou tu préfères voir où ça mène ?';
  return 'J’ai compris. Je prépare une sélection qui correspond au mieux à ta recherche.';
}
