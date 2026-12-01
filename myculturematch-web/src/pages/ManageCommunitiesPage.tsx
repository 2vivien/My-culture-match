import React, { useMemo, useState } from 'react';
import { ChevronLeft, Search, Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { postService } from '@/src/services/postService';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';
import { navigate } from '@/src/lib/router';

/** Page « Manage communities » : communautés rejointes et créées, avec filtre. */
export const ManageCommunitiesPage: React.FC = () => {
  const { setSelectedTribeId } = useAppStore();
  const [filter, setFilter] = useState('');
  const [tab, setTab] = useState<'all' | 'favorites'>('all');
  const [favorites, setFavorites] = useState<string[]>([]);

  const { data: mine = [] } = useQuery({
    queryKey: ['my-tribes'],
    queryFn: postService.getMyTribes,
    staleTime: 1000 * 30,
  });
  const { data: all = [] } = useQuery({
    queryKey: ['tribe-options'],
    queryFn: postService.getTribes,
    staleTime: 1000 * 60,
  });

  const items = useMemo(() => {
    const byId = new Map(all.map((t) => [t.id, t]));
    const merged = [...mine.map((t) => ({ ...byId.get(t.id), ...t })), ...all.filter((t) => !mine.some((m) => m.id === t.id))];
    return merged.filter((t) => t.name.toLowerCase().includes(filter.trim().toLowerCase()));
  }, [mine, all, filter]);

  const shown = tab === 'favorites' ? items.filter((t) => favorites.includes(t.id)) : items;

  const open = (id: string) => { setSelectedTribeId(id); navigate('Tribu'); };
  const toggleFavorite = (id: string) => setFavorites((prev) =>
    prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]);

  return (
    <main className="flex-1 mx-auto w-full max-w-4xl h-full overflow-y-auto hide-scrollbar px-4 sm:px-8 py-6 pb-10 select-none">
      <div className="mb-5 flex items-center gap-3">
        <button type="button" onClick={() => navigate('Home')} aria-label="Retour" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-black tracking-tight text-app-black dark:text-zinc-100">Gérer les communautés</h1>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 rounded-xl border border-app-border bg-white dark:bg-zinc-950 px-4 py-3">
            <Search className="h-4 w-4 text-zinc-400" />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer vos communautés" className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400" />
          </div>

          <div className="mt-4 space-y-2">
            {shown.length === 0 && (
              <p className="rounded-xl bg-zinc-50 dark:bg-zinc-900/50 px-5 py-8 text-center text-sm text-zinc-500">Aucune communauté trouvée.</p>
            )}
            {shown.map((tribe) => (
              <div key={tribe.id} className="flex items-center gap-3 rounded-xl border border-app-border bg-white dark:bg-zinc-950 px-4 py-3">
                <button type="button" onClick={() => open(tribe.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer">
                  {tribe.avatar ? <img src={tribe.avatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="h-10 w-10 shrink-0 rounded-full bg-zinc-100" />}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-app-black dark:text-zinc-100">t/{tribe.name}</span>
                    <span className="block truncate text-xs text-zinc-500">Communauté culturelle</span>
                  </span>
                </button>
                <button type="button" onClick={() => toggleFavorite(tribe.id)} aria-label={`Favori ${tribe.name}`} className="rounded-full p-1.5 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800">
                  <Star className={`h-4 w-4 ${favorites.includes(tribe.id) ? 'fill-amber-400 text-amber-400' : 'text-zinc-400'}`} />
                </button>
                <button type="button" onClick={() => open(tribe.id)} className="rounded-full border border-app-border px-3 py-1.5 text-xs font-bold cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800">Rejoint</button>
              </div>
            ))}
          </div>
        </div>

        <aside className="w-full sm:w-56 shrink-0">
          <div className="space-y-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 p-1">
            <button type="button" onClick={() => setTab('all')} className={`w-full rounded-lg px-3 py-2 text-left text-sm font-bold cursor-pointer ${tab === 'all' ? 'bg-white dark:bg-zinc-900 shadow-sm' : 'text-zinc-500'}`}>Toutes les communautés</button>
            <button type="button" onClick={() => setTab('favorites')} className={`w-full rounded-lg px-3 py-2 text-left text-sm font-bold cursor-pointer ${tab === 'favorites' ? 'bg-white dark:bg-zinc-900 shadow-sm' : 'text-zinc-500'}`}>Favoris</button>
          </div>
        </aside>
      </div>
    </main>
  );
};
