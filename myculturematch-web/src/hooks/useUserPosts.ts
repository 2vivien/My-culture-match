import { useQuery } from '@tanstack/react-query';
import { feedService } from '@/src/services/feedService';
import type { Post } from '@/src/types/post';

/**
 * Publications d'un auteur (onglet « Posts » du profil).
 * `/api/feed` exclut volontairement les posts de l'auteur : ce hook utilise
 * l'endpoint dédié `/api/users/:id/posts` pour ne pas afficher un onglet vide.
 */
export function useUserPosts(userId: string | undefined): { posts: Post[]; isLoading: boolean } {
  const { data: posts = [], isLoading } = useQuery<Post[]>({
    queryKey: ['user-posts', userId],
    queryFn: () => feedService.getUserPosts(userId as string),
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
  });
  return { posts, isLoading };
}
