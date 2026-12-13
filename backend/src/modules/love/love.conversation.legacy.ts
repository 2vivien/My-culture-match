/** Conversation legacy (flag off) : quota search consommé avant tout appel LLM ; moteur lancé seulement par POST /love/searches (#345). */
import { parseLoveQuery, validateCriteria, type LoveSearchCriteria } from './love.ai';
import { assertLoveAdultUser } from './love.admissibility';
import { issueSearchConfirmation } from './love.search-confirmation';
import { consumeLoveQuota } from './love.quota.service';
import { profileSearchDefaults } from './love.profile';
import { detectSensitiveCategories, sensitiveNotice } from './love.guardrails';
import { getLoveProfileAnswers } from './love.profile.service';
import { missingCriteria, PROPOSAL_REPLY, replyForClarify, type LoveConversationResult } from './love.conversation.shared';

export async function handleLoveConversationLegacy(userId: string, messages: string[]): Promise<LoveConversationResult> {
  await assertLoveAdultUser(userId);
  const quota = await consumeLoveQuota('search', userId);
  const combined = messages.join('\n');
  const ignored = detectSensitiveCategories(combined);
  const notice = sensitiveNotice(ignored);
  const parsed = await parseLoveQuery(combined);
  const profile = await getLoveProfileAnswers(userId);
  const defaults = profile ? profileSearchDefaults(profile) : {};
  const criteria: LoveSearchCriteria = { ...defaults, ...Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined)) };
  // Même contrat que la V2 : validation de l'objet fusionné, transmission sans re-parse.
  let applied: LoveSearchCriteria;
  try {
    applied = validateCriteria(criteria);
  } catch {
    const missing = missingCriteria(criteria);
    return { reply: replyForClarify(missing) + notice, phase: 'clarifying', criteria, missing, remainingSearches: quota.remaining ?? -1, ignored };
  }
  const missing = missingCriteria(applied);
  if (missing.length > 0) {
    return { reply: replyForClarify(missing) + notice, phase: 'clarifying', criteria: applied, missing, remainingSearches: quota.remaining ?? -1, ignored };
  }
  // #345 : même contrat que la V2, proposition signée ; le moteur n'est lancé que par POST /love/searches.
  return { reply: PROPOSAL_REPLY + notice, phase: 'proposal', criteria: applied, missing: [], remainingSearches: quota.remaining ?? -1, ignored, confirmation: issueSearchConfirmation(userId, applied) };
}
