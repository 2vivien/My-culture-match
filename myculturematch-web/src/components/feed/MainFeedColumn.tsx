import { Fragment, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useFeed } from '@/src/hooks/useFeed';
import { FeedFilterToggle } from './FeedFilterToggle';
import { PostCard } from './PostCard';
import { InlineCommunityRecommendation } from '@/src/components/follows/InlineCommunityRecommendation';
import { postService } from '@/src/services/postService';
import { fadeInUp, staggerChildren } from '@/src/lib/animations';

export const MainFeedColumn = () => {
  const { posts, isLoading } = useFeed();
  const { data: tribes = [] } = useQuery({
    queryKey: ['tribe-options'],
    queryFn: postService.getTribes,
    staleTime: 1000 * 60,
  });

  // Espacement variable façon Facebook/Instagram : pas de position fixe (10/20/30),
  // un écart aléatoire entre chaque carte et un nombre limité d'insertions.
  const recommendationPositions = useMemo(() => {
    const positions = new Set<number>();
    if (tribes.length === 0 || posts.length === 0) return positions;
    let after = 3 + Math.floor(Math.random() * 4); // première carte après 3 à 6 posts
    while (after < posts.length && positions.size < 3) {
      positions.add(after - 1);
      after += 5 + Math.floor(Math.random() * 10); // 5 à 14 posts entre deux cartes
    }
    return positions;
  }, [posts.length, tribes.length]);

  return (
    <main className="flex-1 max-w-2xl mx-auto w-full flex flex-col min-h-0 pb-6">
      <FeedFilterToggle />

      {isLoading ? (
        <div className="flex justify-center py-10">
          <div className="w-8 h-8 rounded-full border-4 border-app-border dark:border-zinc-800 border-t-app-black dark:border-t-white animate-spin" />
        </div>
      ) : (
        <motion.div
          variants={staggerChildren}
          initial="hidden"
          animate="visible"
          className="flex-1 min-h-0 overflow-y-auto hide-scrollbar bg-white dark:bg-zinc-950 rounded-xl border border-app-border dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800"
        >
          {posts.map((post, index) => (
            <Fragment key={post.id}>
              <motion.div variants={fadeInUp} layout>
                <PostCard post={post} flat communityOnly />
              </motion.div>
              {recommendationPositions.has(index) && <InlineCommunityRecommendation tribes={tribes} />}
            </Fragment>
          ))}
          {posts.length === 0 && (
            <p className="py-16 text-center text-sm text-zinc-500">No posts yet.</p>
          )}
        </motion.div>
      )}
    </main>
  );
};
