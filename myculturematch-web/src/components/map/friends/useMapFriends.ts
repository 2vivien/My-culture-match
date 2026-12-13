import { useEffect } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { followKeys } from '@/src/hooks/useFollows';
import { followService, type FollowStateBatchItem } from '@/src/services/followService';

export type MapPresenceFilterMode = 'all' | 'friends';

/** Taille des lots de statuts follow (borne serveur : 50 ids par requête). */
const FOLLOW_STATE_BATCH_SIZE = 50;

/** Ids fictifs de développement (`mock-…`) : jamais d'appel follow, amis mutuels par construction. */
export function isDevMockUserId(id: string): boolean {
  return id.startsWith('mock-');
}

function chunkIds(ids: string[], size: number): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += size) chunks.push(ids.slice(i, i + size));
  return chunks;
}

/**
 * Amis mutuels parmi les présences affichées : les statuts follow sont récupérés
 * en lots bornés (une requête par tranche de 50 présences distinctes visibles,
 * hors soi) plutôt qu'une requête par personne. Chaque statut reçu amorce le
 * cache par personne de useFollowState : la fiche et les actions
 * Suivre/Demandé/Suivi partagent la même donnée, sans requête supplémentaire.
 * Les ids `mock-` (dev) sont comptés amis sans aucun appel API.
 */
export function useMapFriends(checkinUserIds: string[], currentUserId: string) {
  const queryClient = useQueryClient();
  const ids = [...new Set(checkinUserIds)].filter((id) => Boolean(id) && id !== currentUserId);
  const remoteIds = ids.filter((id) => !isDevMockUserId(id));
  const chunks = chunkIds(remoteIds, FOLLOW_STATE_BATCH_SIZE);
  const queries = useQueries({
    queries: chunks.map((chunk) => ({
      queryKey: followKeys.statuses(chunk.join(',')),
      queryFn: () => followService.getStates(chunk),
      staleTime: 30_000,
      enabled: chunk.length > 0,
    })),
  });
  const states: FollowStateBatchItem[] = queries.flatMap((q) => q.data?.states ?? []);

  // Amorce les caches individuels (boutons follow) avec les statuts du lot.
  useEffect(() => {
    for (const state of states) {
      const cached = queryClient.getQueryData(followKeys.status(state.userId));
      const next = { status: state.status, isFollowingMe: state.isFollowingMe, isPrivate: state.isPrivate };
      if (!cached || JSON.stringify(cached) !== JSON.stringify(next)) {
        queryClient.setQueryData(followKeys.status(state.userId), next);
      }
    }
  }, [states, queryClient]);

  const friendIds = new Set<string>(ids.filter(isDevMockUserId));
  for (const state of states) {
    if (state.status === 'ACCEPTED' && state.isFollowingMe) friendIds.add(state.userId);
  }
  return { friendIds, isLoading: queries.some((q) => q.isLoading) };
}
