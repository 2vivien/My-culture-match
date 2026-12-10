import { redis } from '../../infrastructure/redis';
import {
  SUGGESTION_CACHE_PREFIX, TTL_CRON_WARM_SECONDS, TTL_ON_DEMAND_SECONDS,
} from './follow-suggestion.constants';
import type { FollowSuggestionDto } from './follow-suggestion.types';

export type SuggestionList = { suggestions: FollowSuggestionDto[] };
export const suggestionCacheKey = (userId: string): string => `${SUGGESTION_CACHE_PREFIX}${userId}`;

/** Cache-aside à la demande (15 min) : le calcul n'a lieu que sur miss. */
export async function getCachedFollowSuggestions(userId: string): Promise<SuggestionList> {
  const key = suggestionCacheKey(userId);
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached) as SuggestionList;
  // Import différé : évite un cycle users.service → cache → service → consent → users.service.
  const { getRankedFollowSuggestions } = await import('./follow-suggestion.service');
  const result = await getRankedFollowSuggestions(userId);
  await redis.set(key, JSON.stringify(result), 'EX', TTL_ON_DEMAND_SECONDS);
  return result;
}

/** Préchauffage nocturne : TTL 24 h, même moteur que la route. */
export async function warmFollowSuggestionsCache(userId: string): Promise<number> {
  const { getRankedFollowSuggestions } = await import('./follow-suggestion.service');
  const result = await getRankedFollowSuggestions(userId);
  await redis.set(suggestionCacheKey(userId), JSON.stringify(result), 'EX', TTL_CRON_WARM_SECONDS);
  return result.suggestions.length;
}

/** Invalide immédiatement les listes des utilisateurs concernés par une transition. */
export async function invalidateFollowSuggestionsCache(userIds: string[]): Promise<void> {
  const keys = [...new Set(userIds)].map(suggestionCacheKey);
  if (keys.length > 0) await redis.del(...keys);
}
