/** Conversation legacy (flag off) : quota search consommé avant tout appel LLM, inchangé. */
import { parseLoveQuery, type LoveSearchCriteria } from './love.ai';
import { searchLove, assertLoveAdultUser } from './love.service';
import { consumeLoveQuota } from './love.quota.service';
import { profileSearchDefaults } from './love.profile';
import { detectSensitiveCategories, sensitiveNotice } from './love.guardrails';
import { getLoveProfileAnswers } from './love.profile.service';
import { missingCriteria, replyFor, type LoveConversationResult } from './love.conversation.shared';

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
  const missing = missingCriteria(criteria);
  if (missing.length > 0) {
    return { reply: replyFor(missing, false) + notice, phase: 'clarifying', criteria, missing, remainingSearches: quota.remaining ?? -1, ignored };
  }
  const result = await searchLove(userId, combined, { skipQuota: true });
  return { reply: replyFor([], true) + notice, phase: 'results', criteria, missing: [], remainingSearches: quota.remaining ?? -1, results: result.results, ignored };
}
