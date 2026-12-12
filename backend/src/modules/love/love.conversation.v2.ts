/** Conversation V2 (séquence A5) : LLM meteré par tour, recherche consommée au tour de résultats. */
import { parseLoveQuery, validateCriteria, type LoveSearchCriteria } from './love.ai';
import { assertLoveAdultUser } from './love.admissibility';
import { detectSensitiveCategories, sensitiveNotice } from './love.guardrails';
import { getLoveProfileAnswers } from './love.profile.service';
import { profileSearchDefaults } from './love.profile';
import { consumeLoveQuota, getLoveQuota } from './love.quota.service';
import { searchLoveWithCriteria } from './love.service';
import { missingCriteria, preferencesFollowUp, replyForClarify, replyForOutcome, type LoveConversationResult } from './love.conversation.shared';

export async function handleLoveConversationV2(userId: string, messages: string[]): Promise<LoveConversationResult> {
  await assertLoveAdultUser(userId);
  // Jamais remboursé, y compris si la recherche finale est refusée par le quota 3/7 j.
  await consumeLoveQuota('conversation_llm', userId);
  const combined = messages.join('\n');
  const ignored = detectSensitiveCategories(combined);
  const notice = sensitiveNotice(ignored);
  const parsed = await parseLoveQuery(combined);
  const profile = await getLoveProfileAnswers(userId);
  const defaults = profile ? profileSearchDefaults(profile) : {};
  const criteria: LoveSearchCriteria = { ...defaults, ...Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined)) };
  // L'objet fusionné (profil + demande) est validé tel quel et transmis au moteur sans
  // re-parse : ce qui est renvoyé au client est exactement ce qui a été appliqué.
  let applied: LoveSearchCriteria;
  try {
    applied = validateCriteria(criteria);
  } catch {
    const remaining = await getLoveQuota('search', userId);
    const missing = missingCriteria(criteria);
    return { reply: replyForClarify(missing) + notice, phase: 'clarifying', criteria, missing, remainingSearches: remaining.remaining ?? -1, ignored };
  }
  const missing = missingCriteria(applied);
  if (missing.length > 0) {
    const remaining = await getLoveQuota('search', userId);
    return { reply: replyForClarify(missing) + notice, phase: 'clarifying', criteria: applied, missing, remainingSearches: remaining.remaining ?? -1, ignored };
  }
  const searchQuota = await consumeLoveQuota('search', userId);
  const result = await searchLoveWithCriteria(userId, applied, { skipQuota: true });
  const returnedCriteria: LoveSearchCriteria = {
    ...applied, ...result.criteria,
    ...(applied.distanceKm !== undefined ? { distanceKm: applied.distanceKm } : {}),
    ...(applied.relationshipGoal !== undefined ? { relationshipGoal: applied.relationshipGoal } : {}),
    ...(applied.communication !== undefined ? { communication: applied.communication } : {}),
    ...(applied.conflictStyle !== undefined ? { conflictStyle: applied.conflictStyle } : {}),
  };
  return {
    reply: replyForOutcome(result.results.length) + notice, phase: 'results', criteria: returnedCriteria, missing: [],
    remainingSearches: searchQuota.remaining ?? -1, results: result.results, engine: result.engine, ignored,
    followUp: result.results.length > 0 ? preferencesFollowUp(Boolean(applied.communication ?? profile?.communication)) : undefined,
  };
}
