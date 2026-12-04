import React from 'react';
import { motion } from 'framer-motion';
import { useInfiniteQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { api } from '@/src/services/api';
import { useAppStore } from '@/src/stores/useAppStore';
interface CommentsTabProps {
  user: any;
  isPostsLoading?: boolean;
  isPostsError?: boolean;
  postsError?: unknown;
  onRetryPosts?: () => void;
}

interface UserComment {
  id: string;
  text: string;
  createdAt: string;
  postTitle: string;
}

export const CommentsTab: React.FC<CommentsTabProps> = ({
  user, isPostsLoading, isPostsError, postsError, onRetryPosts,
}) => {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const viewerId = useAppStore((s) => s.currentUser.id);

  // Une seule requête paginée par lot : les commentaires sur les posts d'autres
  // membres sont inclus, sans N+1 ni limite arbitraire à 8 publications.
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<{ comments: UserComment[]; nextCursor: string | null }>({
    queryKey: ['profile-comments', viewerId, user.id],
    enabled: isAuthenticated && !!user.id && !isPostsLoading && !isPostsError,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const cursor = typeof pageParam === 'string' && pageParam
        ? `&cursor=${encodeURIComponent(pageParam)}`
        : '';
      return api.get<{ comments: UserComment[]; nextCursor: string | null }>(
        `/api/posts/comments/by-author/${encodeURIComponent(user.id)}?limit=20${cursor}`,
      );
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 1000 * 60 * 2,
  });

  const comments = data?.pages.flatMap((page) => page.comments) ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto w-full"
    >
      {isPostsLoading || isLoading ? (
        <div className="flex justify-center py-10">
          <div className="w-7 h-7 rounded-full border-4 border-zinc-200 dark:border-zinc-800 border-t-zinc-700 animate-spin" />
        </div>
      ) : isPostsError || isError ? (
        <div className="py-10 text-center">
          <p className="text-sm font-bold text-red-500">
            {isPostsError
              ? (postsError instanceof Error ? postsError.message : 'Impossible de charger les publications.')
              : (error instanceof Error ? error.message : 'Impossible de charger les commentaires.')}
          </p>
          <button
            type="button"
            onClick={isPostsError ? onRetryPosts : () => void refetch()}
            className="mt-3 cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-4 py-2 text-xs font-bold"
          >
            Réessayer
          </button>
        </div>
      ) : comments.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 py-12 text-center">
          <MessageCircle className="w-7 h-7 mx-auto mb-3 text-zinc-400" />
          <p className="text-sm font-bold text-zinc-700 dark:text-zinc-200">No comments yet</p>
          <p className="text-xs text-zinc-500 mt-1">Comments you write on posts will appear here.</p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
          {comments.map((comment) => (
            <div key={comment.id} className="py-4">
              <p className="text-sm text-zinc-800 dark:text-zinc-100">{comment.text}</p>
              <p className="text-[11px] text-zinc-500 mt-1">
                on “{comment.postTitle}” · {new Date(comment.createdAt).toLocaleDateString('fr-FR')}
              </p>
            </div>
          ))}
          {hasNextPage && (
            <button
              type="button"
              onClick={() => void fetchNextPage()}
              disabled={isFetchingNextPage}
              className="m-4 cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-4 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-50"
            >
              {isFetchingNextPage ? 'Chargement…' : 'Voir plus de commentaires'}
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
};
