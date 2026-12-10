/** Conversation V2 (séquence A5) : LLM meteré par tour, recherche consommée au tour de résultats. */
import { parseLoveQuery, type LoveSearchCriteria } from './love.ai';
import { assertLoveAdultUser } from './love.admissibility';
import { detectSensitiveCategories, sensitiveNotice } from './love.guardrails';
import { getLoveProfileAnswers } from './love.profile.service';
import { profileSearchDefaults } from './love.profile';
import { consumeLoveQuota, getLoveQuota } from './love.quota.service';
import { searchLove } from './love.service';
import { missingCriteria, replyFor, type LoveConversationResult } from './love.conversation.shared';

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
  const missing = missingCriteria(criteria);
  if (missing.length > 0) {
    const remaining = await getLoveQuota('search', userId);
    return { reply: replyFor(missing, false) + notice, phase: 'clarifying', criteria, missing, remainingSearches: remaining.remaining ?? -1, ignored };
  }
  const searchQuota = await consumeLoveQuota('search', userId);
  const result = await searchLove(userId, combined, { skipQuota: true });
  return {
    reply: replyFor([], true) + notice, phase: 'results', criteria, missing: [],
    remainingSearches: searchQuota.remaining ?? -1, results: result.results, ignored,
  };
}
