import React, { useEffect, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { useSearch } from '@/src/hooks/useSearch';
import { tribuService } from '@/src/services/tribuService';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { navigate } from '@/src/lib/router';

const TABS = ['All', 'Posts', 'Communities', 'Profiles'] as const;
type Tab = typeof TABS[number];

/** Vraie page de recherche, avec onglets et panneau de communautés à droite. */
export const SearchPage: React.FC = () => {
  const { searchQuery, setSearchQuery, openAuthModal } = useUIStore();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const [tab, setTab] = useState<Tab>('All');
  const [joined, setJoined] = useState<string[]>([]);
  const {
    data, hasQuery, isLoading, error, refetch,
    hasNextPage, fetchNextPage, isFetchingNextPage,
  } = useSearch(searchQuery, 'all');

  // Sans compte : rien ne s'affiche, seul le renvoi vers la connexion se produit.
  useEffect(() => {
    if (!isAuthenticated) openAuthModal();
  }, [isAuthenticated, openAuthModal]);
  if (!isAuthenticated) return null;

  const join = async (id: string) => {
    if (!isAuthenticated) { openAuthModal(); return; }
    try {
      await tribuService.join(id);
      setJoined((prev) => [...prev, id]);
    } catch { /* déjà membre */ }
  };

  const postList = data.posts;
  const tribeList = data.tribes;
  const userList = data.users;

  return (
    <main className="flex-1 h-full overflow-y-auto hide-scrollbar mx-auto w-full max-w-6xl px-4 sm:px-8 py-6">
      {hasQuery && <h1 className="mt-2 text-xl font-black text-app-black dark:text-white">Résultats pour « {searchQuery} »</h1>}

      <div className="mt-5 flex flex-wrap gap-2 border-b border-app-border dark:border-zinc-800 pb-3">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm font-bold cursor-pointer transition-colors ${
              tab === t
                ? 'bg-zinc-200 dark:bg-zinc-800 text-app-black dark:text-white'
                : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {!hasQuery ? (
        <div className="mt-10">
          <p className="mb-3 text-xs font-black uppercase tracking-wider text-zinc-500">Trending</p>
          <div className="space-y-2">
            {['Culture et traditions', 'Langues du monde', 'Cuisine de famille', 'Diaspora'].map((s) => (
              <button key={s} type="button" onClick={() => setSearchQuery(s)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                <TrendingUp className="h-4 w-4 text-zinc-400" />
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : isLoading ? (
        <div className="mt-10 flex justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-[#e77259]" /></div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
          <div className="space-y-6">
            {(tab === 'All' || tab === 'Posts') && (
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-black">Posts</h2>
                  <span className="text-xs text-zinc-500">{postList.length} résultat(s)</span>
                </div>
                {postList.length === 0 ? (
                  <p className="rounded-xl bg-zinc-50 dark:bg-zinc-900 px-4 py-8 text-center text-sm text-zinc-500">Aucun post trouvé.</p>
                ) : (
                  <div className="space-y-3">
                    {postList.map((p) => (
                      <button key={p.id} type="button" onClick={() => navigate('PostDetail', p.id)} className="block w-full rounded-xl border border-app-border bg-white dark:bg-zinc-900 p-4 text-left cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                        <p className="text-xs text-zinc-500">{p.authorName} · {new Date(p.createdAt).toLocaleDateString('fr-FR')}</p>
                        <p className="mt-1 text-sm font-bold text-app-black dark:text-zinc-100">{p.title || p.type}</p>
                        <p className="mt-1 text-xs text-zinc-500 line-clamp-2">{p.tags.map((t) => `#${t}`).join(' ')}</p>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {(tab === 'All' || tab === 'Communities') && (
              <section>
                <h2 className="mb-3 text-lg font-black">Communities</h2>
                {tribeList.length === 0 ? (
                  <p className="rounded-xl bg-zinc-50 dark:bg-zinc-900 px-4 py-8 text-center text-sm text-zinc-500">Aucune communauté trouvée.</p>
                ) : (
                  <div className="space-y-2">
                    {tribeList.map((t) => (
                      <button key={t.id} type="button" onClick={() => navigate('Tribu', t.id)} className="flex w-full items-center gap-3 rounded-xl border border-app-border bg-white dark:bg-zinc-900 p-3 text-left cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                        <ProfileAvatar src={t.avatar ?? undefined} alt={t.name} size="sm" glow="brand" shape="cloud" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">v/{t.name}</span>
                          <span className="block truncate text-xs text-zinc-500">{t.memberCount} membres</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {(tab === 'All' || tab === 'Profiles') && (
              <section>
                <h2 className="mb-3 text-lg font-black">Profiles</h2>
                {userList.length === 0 ? (
                  <p className="rounded-xl bg-zinc-50 dark:bg-zinc-900 px-4 py-8 text-center text-sm text-zinc-500">Aucun profil trouvé.</p>
                ) : (
                  <div className="space-y-2">
                    {userList.map((u) => (
                      <button key={u.id} type="button" onClick={() => navigate('Profil', u.id)} className="flex w-full items-center gap-3 rounded-xl border border-app-border bg-white dark:bg-zinc-900 p-3 text-left cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                        <ProfileAvatar src={u.avatar ?? undefined} alt={u.name} size="sm" glow="brand" shape="cloud" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold">{u.name}</span>
                          <span className="block truncate text-xs text-zinc-500">@{u.username}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 px-4 py-4 text-center text-sm font-bold text-red-500">
                Résultats indisponibles.
                <button type="button" onClick={() => void refetch()} className="ml-2 cursor-pointer underline">Réessayer</button>
              </div>
            )}
            {hasNextPage && (
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage}
                className="mx-auto block cursor-pointer rounded-full bg-zinc-100 dark:bg-zinc-800 px-5 py-2 text-xs font-bold disabled:opacity-50"
              >
                {isFetchingNextPage ? 'Chargement…' : 'Charger plus de résultats'}
              </button>
            )}
          </div>

          <aside className="rounded-[20px] border border-app-border bg-zinc-50/70 dark:bg-zinc-900/50 p-4">
            <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-zinc-500">Communities</h3>
            <div className="space-y-3">
              {tribeList.slice(0, 6).map((t) => (
                <div key={t.id} className="flex items-start gap-3">
                  <ProfileAvatar src={t.avatar ?? undefined} alt={t.name} size="sm" glow="brand" shape="cloud" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold">{t.name}</p>
                      <button
                        type="button"
                        onClick={() => void join(t.id)}
                        disabled={joined.includes(t.id)}
                        className="rounded-full bg-zinc-900 dark:bg-zinc-100 px-3 py-1 text-[10px] font-black text-white dark:text-zinc-900 cursor-pointer disabled:opacity-40"
                      >
                        {joined.includes(t.id) ? 'Joined' : 'Join'}
                      </button>
                    </div>
                    <p className="line-clamp-2 text-[11px] text-zinc-500">{t.description || 'Communauté culturelle'}</p>
                    <p className="text-[10px] text-zinc-400">{t.memberCount} membres</p>
                  </div>
                </div>
              ))}
              {tribeList.length === 0 && <p className="text-xs text-zinc-500">Aucune communauté.</p>}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
};
