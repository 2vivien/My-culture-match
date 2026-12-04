import React from 'react';
import { motion } from 'framer-motion';
import { PostCard } from '@/src/components/feed/PostCard';
import type { Post } from '@/src/types/post';

interface PostsTabProps {
  user: any;
  posts: Post[];
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
  hasMore?: boolean;
  isFetchingMore?: boolean;
  onLoadMore?: () => void;
}

export const PostsTab: React.FC<PostsTabProps> = ({
  user, posts, isLoading, isError, error, onRetry, hasMore, isFetchingMore, onLoadMore,
}) => {
  const userPosts = posts.filter(p => p.author.id === user.id);

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <div className="w-7 h-7 rounded-full border-4 border-zinc-200 dark:border-zinc-800 border-t-zinc-700 animate-spin" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm font-bold text-red-500">
          {error instanceof Error ? error.message : 'Impossible de charger les publications.'}
        </p>
        <button type="button" onClick={onRetry} className="mt-3 cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-4 py-2 text-xs font-bold">
          Réessayer
        </button>
      </div>
    );
  }

  if (userPosts.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -15 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col items-center justify-center py-16 text-center max-w-2xl mx-auto w-full"
      >
        <p className="text-sm font-bold text-app-black dark:text-zinc-200">Aucune post publiée pour le moment</p>
        <p className="text-xs text-app-gray mt-1.5 max-w-sm">
          Les posts que vous partagerez apparaîtront ici. Lancez-vous avec le bouton « Create » !
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-6 max-w-2xl mx-auto w-full"
    >
      {userPosts.map((post) => (
        <motion.div key={post.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <PostCard post={post} flat communityOnly />
        </motion.div>
      ))}
      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={isFetchingMore}
          className="mx-auto cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-5 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-50"
        >
          {isFetchingMore ? 'Chargement…' : 'Charger plus de publications'}
        </button>
      )}
    </motion.div>
  );
};
