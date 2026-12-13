import React from 'react';
import { motion } from 'framer-motion';
import { Bookmark } from 'lucide-react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { PostCard } from '@/src/components/feed/PostCard';
import { api } from '@/src/services/api';
import { mapHydratedPost } from '@/src/lib/postMapper';
import type { Post } from '@/src/types/post';
import { useAppStore } from '@/src/stores/useAppStore';

/**
 * Onglet Enregistrements : vrais posts sauvegardés via /api/posts/saves/list.
 */
export const SavesTab: React.FC = () => {
  const viewerId = useAppStore((s) => s.currentUser.id);
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<{ posts: Post[]; nextCursor: string | null }>({
    queryKey: ['saves', viewerId],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const cursor = typeof pageParam === 'string' ? `&cursor=${encodeURIComponent(pageParam)}` : '';
      const result = await api.get<{ posts: Record<string, unknown>[]; nextCursor: string | null }>(
        `/api/posts/saves/list?limit=20${cursor}`,
      );
      return {
        posts: (result.posts ?? []).map(mapHydratedPost),
        nextCursor: result.nextCursor ?? null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 1000 * 60 * 2,
  });

  const savedPosts = [...new Map(
    (data?.pages.flatMap((page) => page.posts) ?? []).map((post) => [post.id, post]),
  ).values()];

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-6 max-w-2xl mx-auto w-full"
    >
      <div className="bg-white dark:bg-[#161b22] rounded-2xl p-6 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col gap-2 mb-2 text-center">
        <Bookmark className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
        <h3 className="font-black text-[#2e3552] dark:text-white text-lg">Your Saved Posts</h3>
        <p className="text-sm text-[#9aa3b8]">Only you can see what you've saved. Rediscover these posts anytime.</p>
      </div>

      {isLoading && (
        <div className="flex justify-center py-10">
          <div className="w-8 h-8 rounded-full border-4 border-app-border dark:border-zinc-800 border-t-app-black dark:border-t-white animate-spin" />
        </div>
      )}

      {isError && (
        <div className="py-8 text-center">
          <p className="text-sm font-semibold text-red-500">
            {error instanceof Error ? error.message : 'Chargement impossible.'}
          </p>
          <button type="button" onClick={() => void refetch()} className="mt-3 cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-4 py-2 text-xs font-bold">
            Réessayer
          </button>
        </div>
      )}

      {!isLoading && !isError && savedPosts.length === 0 && (
        <div className="text-center py-8 text-sm text-app-gray">
          Aucune post enregistrée. Utilisez « Save this Post » sur un post pour le retrouver ici.
        </div>
      )}

      {savedPosts.map((post) => (
        <motion.div key={post.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <PostCard post={post} flat communityOnly />
        </motion.div>
      ))}
      {hasNextPage && !isError && (
        <button
          type="button"
          onClick={() => void fetchNextPage()}
          disabled={isFetchingNextPage}
          className="mx-auto cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-5 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-50"
        >
          {isFetchingNextPage ? 'Chargement…' : 'Charger plus d’enregistrements'}
        </button>
      )}
    </motion.div>
  );
};
