import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { followService, type FollowStatus, type FollowUser } from '@/src/services/followService';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { FollowButton } from '@/src/components/follows/FollowButton';
import { useAppStore } from '@/src/stores/useAppStore';

interface FollowListModalProps {
  open: boolean;
  userId: string;
  initialTab?: 'followers' | 'following';
  onClose: () => void;
}

/** Popup Followers / Following façon Instagram : onglets, recherche, liste, bouton suivre. */
export const FollowListModal: React.FC<FollowListModalProps> = ({
  open, userId, initialTab = 'followers', onClose,
}) => {
  const [tab, setTab] = useState<'followers' | 'following'>(initialTab);
  const [search, setSearch] = useState('');
  const viewerId = useAppStore((s) => s.currentUser.id);

  useEffect(() => {
    if (open) { setTab(initialTab); setSearch(''); }
  }, [open, initialTab]);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<{ items: FollowUser[]; nextCursor: string | null }>({
    queryKey: ['follows', 'list', viewerId, tab, userId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const cursor = typeof pageParam === 'string' ? pageParam : undefined;
      return tab === 'followers'
        ? followService.getFollowers(userId, cursor)
        : followService.getFollowing(userId, cursor);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: open && !!userId,
    staleTime: 30_000,
  });

  // La pagination peut chevaucher deux pages : on dédoublonne par identifiant.
  const items: FollowUser[] = [...new Map(
    (data?.pages.flatMap((page) => page.items) ?? []).map((user) => [user.id, user]),
  ).values()];
  const filtered = useMemo(
    () => items.filter((u) =>
      `${u.name} ${u.username}`.toLowerCase().includes(search.trim().toLowerCase())),
    [items, search],
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, y: 16, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 16, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 340 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[80vh] overflow-hidden rounded-[24px] bg-white dark:bg-zinc-900 border border-app-border dark:border-zinc-800 shadow-2xl flex flex-col"
          >
            <div className="relative flex items-center justify-center px-5 py-4 border-b border-app-border/60 shrink-0">
              <button onClick={onClose} aria-label="Fermer" className="absolute left-4 w-8 h-8 rounded-full flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-black">Abonnements</h3>
            </div>

            <div className="flex border-b border-app-border/60 shrink-0">
              {(['followers', 'following'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTab(value)}
                  className={`flex-1 py-3 text-sm font-black transition-colors cursor-pointer ${tab === value ? 'text-app-black dark:text-white border-b-2 border-[#e77259]' : 'text-zinc-400'}`}
                >
                  {value === 'followers' ? 'Followers' : 'Following'}
                </button>
              ))}
            </div>

            <div className="px-4 pt-3 pb-2 shrink-0">
              <div className="flex items-center gap-3 rounded-2xl bg-zinc-100 dark:bg-zinc-800 px-4 py-2.5">
                <Search className="w-4 h-4 text-zinc-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher"
                  className="bg-transparent outline-none text-sm font-semibold flex-1 placeholder:text-zinc-400"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 hide-scrollbar">
              {isLoading ? (
                <p className="py-8 text-center text-sm text-zinc-400">Chargement…</p>
              ) : isError ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-semibold text-red-500">
                    {error instanceof Error ? error.message : 'Chargement impossible.'}
                  </p>
                  <button type="button" onClick={() => void refetch()} className="mt-3 cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-4 py-2 text-xs font-bold">
                    Réessayer
                  </button>
                </div>
              ) : filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-400">
                  {search ? `Aucun résultat pour « ${search} ».` : 'Aucune personne pour le moment.'}
                </p>
              ) : (
                filtered.map((u) => (
                  <div key={u.id} className="flex items-center gap-3 py-2.5">
                    <ProfileAvatar src={u.avatar ?? undefined} alt={u.name} size="md" shape="cloud" glow="none" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-app-black dark:text-zinc-100">{u.name}</p>
                      <p className="truncate text-xs text-zinc-500">@{u.username}</p>
                      {u.mutualCount ? (
                        <p className="truncate text-[11px] text-zinc-400">
                          Suivi(e) par {u.mutualUsername ?? `${u.mutualCount} personne(s)`}
                        </p>
                      ) : null}
                    </div>
                    <div className="w-28 shrink-0">
                      <FollowButton
                        targetId={u.id}
                        status={(u.myFollowStatus ?? 'NONE') as FollowStatus}
                        isFollowingMe={u.isFollowingMe ?? false}
                        isPrivate={u.isPrivate}
                        size="sm"
                      />
                    </div>
                  </div>
                ))
              )}
              {hasNextPage && !isError && (
                <button
                  type="button"
                  onClick={() => void fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="mx-auto mt-3 block cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-4 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-50"
                >
                  {isFetchingNextPage ? 'Chargement…' : 'Voir plus'}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
