import { z } from 'zod';
import { parseLoveQuery, type LoveSearchCriteria } from './love.ai';
import { searchLove, assertLoveAdultUser } from './love.service';
import { consumeLoveQuota } from './love.quota.service';
import { profileSearchDefaults } from './love.profile';
import { detectSensitiveCategories, sensitiveNotice, type SensitiveCategory } from './love.guardrails';
import { getLoveProfileAnswers } from './love.profile.service';

export const loveConversationSchema = z.object({
  messages: z.array(z.string().trim().min(1).max(1000)).min(1).max(12),
});

export type LoveConversationResult = {
  reply: string;
  phase: 'clarifying' | 'results';
  criteria: LoveSearchCriteria;
  missing: string[];
  remainingSearches: number;
  /** Catégories sensibles mentionnées dans la demande et volontairement ignorées. */
  ignored: SensitiveCategory[];
  results?: Awaited<ReturnType<typeof searchLove>>['results'];
};

function missingCriteria(criteria: LoveSearchCriteria): string[] {
  const missing: string[] = [];
  if (!criteria.genders?.length) missing.push('gender');
  if (criteria.ageMin === undefined && criteria.ageMax === undefined) missing.push('age');
  if (!criteria.relationshipGoal) missing.push('goal');
  return missing;
}

function replyFor(missing: string[], hasResults: boolean): string {
  if (hasResults) return 'Voilà ma sélection. J’ai gardé seulement les 4 profils les plus pertinents selon tes critères et les règles de consentement.';
  if (missing[0] === 'gender') return 'D’accord. Tu recherches plutôt une femme, un homme, ou tu es ouvert aux deux ?';
  if (missing[0] === 'age') return 'Très bien. Tu as une tranche d’âge en tête, ou tu préfères que je laisse ce critère ouvert ?';
  if (missing[0] === 'goal') return 'Et côté relation, tu recherches plutôt quelque chose de sérieux, sans engagement, ou tu préfères voir où ça mène ?';
  return 'J’ai compris. Je prépare une sélection qui correspond au mieux à ta recherche.';
}

export async function handleLoveConversation(userId: string, messages: string[]): Promise<LoveConversationResult> {
  await assertLoveAdultUser(userId);
  // Le quota est consommé AVANT tout appel au modèle : sans cela, les tours de clarification
  // permettent d'appeler le LLM autant de fois que voulu (#116).
  const quota = await consumeLoveQuota('search', userId);
  const combined = messages.join('\n');
  const ignored = detectSensitiveCategories(combined);
  const notice = sensitiveNotice(ignored);
  const parsed = await parseLoveQuery(combined);
  const profile = await getLoveProfileAnswers(userId);
  // Le profil ne complète que ce que la personne n'a pas dit : sa demande actuelle prime toujours.
  const defaults = profile ? profileSearchDefaults(profile) : {};
  const criteria: LoveSearchCriteria = { ...defaults, ...Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined)) };
  const missing = missingCriteria(criteria);
  if (missing.length > 0) {
    return { reply: replyFor(missing, false) + notice, phase: 'clarifying', criteria, missing, remainingSearches: quota.remaining ?? -1, ignored };
  }
  // Le quota a déjà été consommé ci-dessus : éviter un second décompte sur la recherche finale.
  const result = await searchLove(userId, combined, { skipQuota: true });
  return { reply: replyFor([], true) + notice, phase: 'results', criteria, missing: [], remainingSearches: quota.remaining ?? -1, results: result.results, ignored };
}
