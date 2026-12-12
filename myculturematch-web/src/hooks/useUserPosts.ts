import { useInfiniteQuery } from '@tanstack/react-query';
import { feedService } from '@/src/services/feedService';
import type { Post } from '@/src/types/post';

/**
 * Publications d'un auteur (onglet « Posts » du profil), paginées par curseur.
 * `/api/feed` exclut volontairement les posts de l'auteur : ce hook utilise
 * l'endpoint dédié `/api/users/:id/posts` pour ne pas afficher un onglet vide.
 */
export function useUserPosts(userId: string | undefined) {
  const query = useInfiniteQuery<{ posts: Post[]; nextCursor: string | null }>({
    queryKey: ['user-posts', userId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => feedService.getUserPosts(
      userId as string,
      typeof pageParam === 'string' ? pageParam : undefined,
    ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    // 'user-current' = placeholder local du store, pas un id serveur (403 évité).
    enabled: Boolean(userId) && userId !== 'user-current',
    staleTime: 1000 * 30,
  });

  // Deux pages peuvent se chevaucher si un post est inséré pendant la pagination.
  const posts = [...new Map(
    (query.data?.pages.flatMap((page) => page.posts) ?? []).map((post) => [post.id, post]),
  ).values()];

  return {
    posts,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    fetchNextPage: query.fetchNextPage,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
  };
}
