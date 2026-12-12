/** Conversation legacy (flag off) : quota search consommé avant tout appel LLM, inchangé. */
import { parseLoveQuery, validateCriteria, type LoveSearchCriteria } from './love.ai';
import { searchLoveWithCriteria, assertLoveAdultUser } from './love.service';
import { consumeLoveQuota } from './love.quota.service';
import { profileSearchDefaults } from './love.profile';
import { detectSensitiveCategories, sensitiveNotice } from './love.guardrails';
import { getLoveProfileAnswers } from './love.profile.service';
import { missingCriteria, preferencesFollowUp, replyForClarify, replyForOutcome, type LoveConversationResult } from './love.conversation.shared';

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
  const result = await searchLoveWithCriteria(userId, applied, { skipQuota: true });
  const returnedCriteria: LoveSearchCriteria = {
    ...applied, ...result.criteria,
    ...(applied.distanceKm !== undefined ? { distanceKm: applied.distanceKm } : {}),
    ...(applied.relationshipGoal !== undefined ? { relationshipGoal: applied.relationshipGoal } : {}),
    ...(applied.communication !== undefined ? { communication: applied.communication } : {}),
    ...(applied.conflictStyle !== undefined ? { conflictStyle: applied.conflictStyle } : {}),
  };
  return { reply: replyForOutcome(result.results.length) + notice, phase: 'results', criteria: returnedCriteria, missing: [], remainingSearches: quota.remaining ?? -1, results: result.results, engine: result.engine, ignored, followUp: result.results.length > 0 ? preferencesFollowUp(Boolean(applied.communication ?? profile?.communication)) : undefined };
}
