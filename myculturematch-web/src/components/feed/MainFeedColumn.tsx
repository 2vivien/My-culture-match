import { Fragment, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useFeed } from '@/src/hooks/useFeed';
import { FeedFilterToggle } from './FeedFilterToggle';
import { PostCard } from './PostCard';
import { fadeInUp, staggerChildren } from '@/src/lib/animations';
import { InlineCommunityRecommendation } from '@/src/components/follows/InlineCommunityRecommendation';
import { InlineFollowerRecommendation } from '@/src/components/follows/InlineFollowerRecommendation';
import { postService } from '@/src/services/postService';
import { useFollowSuggestions } from '@/src/hooks/useFollows';

type RecommendationKind = 'people' | 'communities';

export const MainFeedColumn = () => {
  const { posts, isLoading } = useFeed();
  const { data: tribes = [] } = useQuery({
    queryKey: ['tribe-options'],
    queryFn: postService.getTribes,
    staleTime: 1000 * 60,
  });
  const { data: followData } = useFollowSuggestions();
  const people = followData?.suggestions ?? [];

  // Espacement variable façon Facebook/Instagram : pas de position fixe (10/20/30),
  // un écart aléatoire entre chaque carte et un nombre limité d'insertions.
  // Le type alterne en partant d'un choix aléatoire : communautés ET personnes apparaissent.
  const recommendations = useMemo(() => {
    const map = new Map<number, RecommendationKind>();
    const hasPeople = people.length > 0;
    const hasTribes = tribes.length > 0;
    if ((!hasPeople && !hasTribes) || posts.length === 0) return map;
    const startWithPeople = hasPeople && (!hasTribes || Math.random() < 0.5);
    let after = 3 + Math.floor(Math.random() * 4);
    let slot = 0;
    while (after < posts.length && map.size < 3) {
      const usePeople = hasPeople && (hasTribes ? (slot + (startWithPeople ? 0 : 1)) % 2 === 0 : true);
      map.set(after - 1, usePeople ? 'people' : 'communities');
      slot += 1;
      after += 5 + Math.floor(Math.random() * 10);
    }
    return map;
  }, [posts.length, tribes.length, people.length]);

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
              {recommendations.get(index) === 'people' && <InlineFollowerRecommendation suggestions={people} />}
              {recommendations.get(index) === 'communities' && <InlineCommunityRecommendation tribes={tribes} />}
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
