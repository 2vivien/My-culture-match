import { redis } from '../../infrastructure/redis';
import {
  SUGGESTION_CACHE_PREFIX, TTL_CRON_WARM_SECONDS, TTL_ON_DEMAND_SECONDS,
} from './follow-suggestion.constants';
import type { FollowSuggestionDto } from './follow-suggestion.types';

export type SuggestionList = { suggestions: FollowSuggestionDto[] };
export const suggestionCacheKey = (userId: string): string => `${SUGGESTION_CACHE_PREFIX}${userId}`;
export const reverseIndexKey = (candidateId: string): string => `${SUGGESTION_CACHE_PREFIX}by-user:${candidateId}`;

/** Index inverse : quels viewers ont eu ce candidat, pour invalider aussi leurs listes. */
async function indexCandidates(viewerId: string, suggestions: readonly FollowSuggestionDto[], ttl: number): Promise<void> {
  const ids = [...new Set(suggestions.map((item) => item.id))];
  await Promise.all(ids.map(async (id) => {
    const key = reverseIndexKey(id);
    await redis.sadd(key, viewerId);
    await redis.expire(key, ttl);
  }));
}

/** Cache-aside à la demande (15 min) : le calcul n'a lieu que sur miss. */
export async function getCachedFollowSuggestions(userId: string): Promise<SuggestionList> {
  const key = suggestionCacheKey(userId);
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached) as SuggestionList;
  // Import différé : évite un cycle users.service → cache → service → consent → users.service.
  const { getRankedFollowSuggestions } = await import('./follow-suggestion.service');
  const result = await getRankedFollowSuggestions(userId);
  await redis.set(key, JSON.stringify(result), 'EX', TTL_ON_DEMAND_SECONDS);
  await indexCandidates(userId, result.suggestions, TTL_ON_DEMAND_SECONDS);
  return result;
}

/** Préchauffage nocturne : TTL 24 h, même moteur que la route. */
export async function warmFollowSuggestionsCache(userId: string): Promise<number> {
  const { getRankedFollowSuggestions } = await import('./follow-suggestion.service');
  const result = await getRankedFollowSuggestions(userId);
  await redis.set(suggestionCacheKey(userId), JSON.stringify(result), 'EX', TTL_CRON_WARM_SECONDS);
  await indexCandidates(userId, result.suggestions, TTL_CRON_WARM_SECONDS);
  return result.suggestions.length;
}

/** Invalide la liste du viewer, celle des viewers ayant eu l'utilisateur comme candidat, et l'index inverse. */
export async function invalidateFollowSuggestionsCache(userIds: string[]): Promise<void> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return;
  const owners = await Promise.all(ids.map((id) => redis.smembers(reverseIndexKey(id))));
  const viewers = owners.flat();
  const keys = [...new Set([...ids, ...viewers].map(suggestionCacheKey))];
  await redis.del(...keys, ...ids.map(reverseIndexKey));
}
