import { useQueries } from '@tanstack/react-query';
import { followKeys } from '@/src/hooks/useFollows';
import { followService } from '@/src/services/followService';

export type MapPresenceFilterMode = 'all' | 'friends';

/** Ids fictifs de développement (`mock-…`) : jamais d'appel follow, amis mutuels par construction. */
export function isDevMockUserId(id: string): boolean {
  return id.startsWith('mock-');
}

/**
 * Amis mutuels parmi les présences affichées : un statut follow par personne
 * distincte visible (hors soi), jamais pour toute la liste de relations.
 * La clé React Query est celle de useFollowState : la fiche personne et les
 * actions Suivre/Demandé/Suivi partagent le même cache, sans requête en double.
 * Les ids `mock-` (dev) sont comptés amis sans aucun appel API.
 */
export function useMapFriends(checkinUserIds: string[], currentUserId: string) {
  const ids = [...new Set(checkinUserIds)].filter((id) => Boolean(id) && id !== currentUserId);
  const remoteIds = ids.filter((id) => !isDevMockUserId(id));
  const queries = useQueries({
    queries: remoteIds.map((id) => ({
      queryKey: followKeys.status(id),
      queryFn: () => followService.getState(id),
      staleTime: 30_000,
    })),
  });
  const friendIds = new Set<string>(ids.filter(isDevMockUserId));
  remoteIds.forEach((id, i) => {
    const state = queries[i]?.data;
    if (state?.status === 'ACCEPTED' && state.isFollowingMe) friendIds.add(id);
  });
  return { friendIds, isLoading: queries.some((q) => q.isLoading) };
}
