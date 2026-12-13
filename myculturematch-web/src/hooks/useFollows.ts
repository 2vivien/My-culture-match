import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  followService,
  type FollowRequestsResponse,
  type FollowStateResponse,
  type FollowSuggestionsResponse,
  type FollowStatus,
} from '@/src/services/followService';
import { useAppStore } from '@/src/stores/useAppStore';

export const followKeys = {
  all: ['follows'] as const,
  status: (id: string) => ['follows', 'status', id] as const,
  statuses: (idsKey: string) => ['follows', 'statuses', idsKey] as const,
  requests: () => ['follows', 'requests'] as const,
  suggestions: () => ['follows', 'suggestions'] as const,
};

/** Une relation confirmée change les compteurs, les listes et les profils des deux camps. */
function invalidateRelationshipData(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: ['user'] });
  void queryClient.invalidateQueries({ queryKey: ['follows', 'list'] });
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('profile:')) localStorage.removeItem(key);
    }
  } catch {
    // cache local indisponible : les requêtes React Query sont déjà invalidées.
  }
}

export function useFollowState(targetId?: string | null) {
  return useQuery<FollowStateResponse>({
    queryKey: followKeys.status(targetId ?? ''),
    queryFn: () => followService.getState(targetId as string),
    enabled: Boolean(targetId),
    staleTime: 30_000,
  });
}

export function useFollowRequests() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery<FollowRequestsResponse>({
    queryKey: followKeys.requests(),
    queryFn: followService.getRequests,
    staleTime: 1000 * 60,
    enabled: isAuthenticated,
  });
}

export function useFollowSuggestions() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery<FollowSuggestionsResponse>({
    queryKey: followKeys.suggestions(),
    queryFn: followService.getSuggestions,
    staleTime: 1000 * 60 * 5,
    enabled: isAuthenticated,
  });
}

/** Mutations avec mise à jour optimiste : l'UI change avant la réponse réseau. */
export function useFollowActions() {
  const queryClient = useQueryClient();

  const writeStatus = (targetId: string, status: FollowStatus) => {
    queryClient.setQueryData<FollowStateResponse>(followKeys.status(targetId), (old) =>
      old ? { ...old, status } : old,
    );
  };

  const follow = useMutation({
    mutationFn: ({ targetId }: { targetId: string; isPrivate: boolean }) => followService.follow(targetId),
    onMutate: async ({ targetId, isPrivate }) => {
      await queryClient.cancelQueries({ queryKey: followKeys.status(targetId) });
      const previous = queryClient.getQueryData<FollowStateResponse>(followKeys.status(targetId));
      writeStatus(targetId, isPrivate ? 'PENDING' : 'ACCEPTED');
      return { previous, targetId };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(followKeys.status(context.targetId), context.previous);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: followKeys.status(variables.targetId) });
      void queryClient.invalidateQueries({ queryKey: followKeys.requests() });
      void queryClient.invalidateQueries({ queryKey: followKeys.suggestions() });
      void queryClient.invalidateQueries({ queryKey: ['follows', 'list'] });
      invalidateRelationshipData(queryClient);
    },
  });

  const unfollow = useMutation({
    mutationFn: (targetId: string) => followService.unfollow(targetId),
    onMutate: async (targetId) => {
      await queryClient.cancelQueries({ queryKey: followKeys.status(targetId) });
      const previous = queryClient.getQueryData<FollowStateResponse>(followKeys.status(targetId));
      writeStatus(targetId, 'NONE');
      return { previous, targetId };
    },
    onError: (_error, _targetId, context) => {
      if (context?.previous) queryClient.setQueryData(followKeys.status(context.targetId), context.previous);
    },
    onSettled: (_data, _error, targetId) => {
      void queryClient.invalidateQueries({ queryKey: followKeys.status(targetId) });
      void queryClient.invalidateQueries({ queryKey: followKeys.suggestions() });
      void queryClient.invalidateQueries({ queryKey: ['follows', 'list'] });
      invalidateRelationshipData(queryClient);
    },
  });

  const accept = useMutation({
    mutationFn: (requesterId: string) => followService.acceptRequest(requesterId),
    onMutate: async (requesterId) => {
      await queryClient.cancelQueries({ queryKey: followKeys.requests() });
      const previous = queryClient.getQueryData<FollowRequestsResponse>(followKeys.requests());
      queryClient.setQueryData<FollowRequestsResponse>(followKeys.requests(), (old) => old && ({
        ...old,
        requests: old.requests.filter((r) => r.id !== requesterId),
        count: Math.max(0, old.count - 1),
      }));
      return { previous };
    },
    onError: (_error, _requesterId, context) => {
      if (context?.previous) queryClient.setQueryData(followKeys.requests(), context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: followKeys.requests() });
      void queryClient.invalidateQueries({ queryKey: followKeys.all });
      invalidateRelationshipData(queryClient);
    },
  });

  const decline = useMutation({
    mutationFn: (requesterId: string) => followService.declineRequest(requesterId),
    onMutate: async (requesterId) => {
      await queryClient.cancelQueries({ queryKey: followKeys.requests() });
      const previous = queryClient.getQueryData<FollowRequestsResponse>(followKeys.requests());
      queryClient.setQueryData<FollowRequestsResponse>(followKeys.requests(), (old) => old && ({
        ...old,
        requests: old.requests.filter((r) => r.id !== requesterId),
        count: Math.max(0, old.count - 1),
      }));
      return { previous };
    },
    onError: (_error, _requesterId, context) => {
      if (context?.previous) queryClient.setQueryData(followKeys.requests(), context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: followKeys.requests() });
      void queryClient.invalidateQueries({ queryKey: ['follows', 'list'] });
      invalidateRelationshipData(queryClient);
    },
  });

  const dismiss = useMutation({
    mutationFn: (targetId: string) => followService.dismissSuggestion(targetId),
    onMutate: async (targetId) => {
      await queryClient.cancelQueries({ queryKey: followKeys.suggestions() });
      const previous = queryClient.getQueryData<FollowSuggestionsResponse>(followKeys.suggestions());
      queryClient.setQueryData<FollowSuggestionsResponse>(followKeys.suggestions(), (old) => old && ({
        ...old, suggestions: old.suggestions.filter((s) => s.id !== targetId),
      }));
      return { previous };
    },
    onError: (_error, _targetId, context) => {
      if (context?.previous) queryClient.setQueryData(followKeys.suggestions(), context.previous);
    },
  });

  const setPrivacy = useMutation({
    mutationFn: (isPrivate: boolean) => followService.setPrivacy(isPrivate),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: followKeys.all });
      invalidateRelationshipData(queryClient);
    },
  });

  return {
    follow: (targetId: string, isPrivate = false) => follow.mutate({ targetId, isPrivate }),
    followAsync: (targetId: string, isPrivate = false) => follow.mutateAsync({ targetId, isPrivate }),
    unfollow: (targetId: string) => unfollow.mutate(targetId),
    unfollowAsync: (targetId: string) => unfollow.mutateAsync(targetId),
    accept: (requesterId: string) => accept.mutate(requesterId),
    acceptAsync: (requesterId: string) => accept.mutateAsync(requesterId),
    decline: (requesterId: string) => decline.mutate(requesterId),
    dismiss: (targetId: string) => dismiss.mutate(targetId),
    setPrivacy: (isPrivate: boolean) => setPrivacy.mutate(isPrivate),
    isFollowing: follow.isPending,
    isAccepting: accept.isPending,
  };
}
