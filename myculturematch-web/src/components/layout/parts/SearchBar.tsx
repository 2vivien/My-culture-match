import React, { useEffect, useRef, useState } from 'react';
import { Search, TrendingUp } from 'lucide-react';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { useTribeOptions } from '@/src/hooks/useTribeOptions';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';

const TRENDING = [
  'Culture et traditions',
  'Langues du monde',
  'Cuisine de famille',
  'Diaspora',
  'Rites et célébrations',
];

export const SearchBar = () => {
  const { searchQuery, setSearchQuery, setActiveTab, openAuthModal } = useUIStore();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isAuthModalOpen = useUIStore((s) => s.isAuthModalOpen);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Quand le popup se ferme, il redonne le focus au champ qui avait le focus :
  // sans cette garde, ce focus relancerait le popup en boucle.
  const wasAuthModalOpen = useRef(isAuthModalOpen);
  const suppressRefocus = useRef(false);
  if (wasAuthModalOpen.current && !isAuthModalOpen) suppressRefocus.current = true;
  wasAuthModalOpen.current = isAuthModalOpen;
  useEffect(() => {
    if (!suppressRefocus.current) return;
    const timer = window.setTimeout(() => { suppressRefocus.current = false; }, 0);
    return () => window.clearTimeout(timer);
  }, [isAuthModalOpen]);

  // Sans compte, la recherche ne s'ouvre jamais : renvoi direct vers la connexion.
  const requireLogin = () => {
    if (isAuthenticated) return false;
    inputRef.current?.blur();
    openAuthModal();
    return true;
  };

  const { data: tribes = [] } = useTribeOptions();

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const go = () => {
    if (requireLogin()) return;
    setActiveTab('Search');
    setOpen(false);
  };

  const pick = (value: string) => {
    if (requireLogin()) return;
    setSearchQuery(value);
    go();
  };

  return (
    <div ref={ref} className="hidden md:block absolute left-1/2 -translate-x-1/2 w-full max-w-xl relative group">
      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
        <Search className="w-5.5 h-5.5 text-app-gray group-focus-within:text-app-black dark:group-focus-within:text-white transition-colors" />
      </div>
      <input
        ref={inputRef}
        type="text"
        value={searchQuery}
        onChange={(e) => { if (requireLogin()) return; setSearchQuery(e.target.value); setOpen(true); }}
        onFocus={() => { if (suppressRefocus.current) return; if (!requireLogin()) setOpen(true); }}
        onKeyDown={(e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') setOpen(false); }}
        placeholder="Search..."
        className="w-full bg-zinc-100 dark:bg-zinc-800 text-app-black dark:text-white placeholder-app-gray border border-app-border dark:border-zinc-800 rounded-full py-3 pl-12 pr-28 shadow-sm focus:border-app-gray dark:focus:border-zinc-600 focus:ring-1 focus:ring-app-gray/40 dark:focus:ring-zinc-600 transition-all outline-none text-base font-medium"
      />
      <div className="absolute inset-y-1 right-1">
        <button
          onClick={go}
          className="bg-white dark:bg-zinc-800 text-app-black dark:text-white border border-app-border dark:border-zinc-700 px-6 py-2.5 rounded-full text-sm font-black hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
        >
          Search
        </button>
      </div>

      {open && (
        <div className="absolute top-full mt-2 left-0 right-0 max-h-[70vh] overflow-y-auto rounded-[24px] border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl z-[60] p-4 hide-scrollbar">
          <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-3 border-b border-app-border/60">
            {tribes.slice(0, 6).map((t) => (
              <button key={t.id} type="button" onClick={() => pick(t.name)} className="flex w-16 shrink-0 flex-col items-center gap-1 cursor-pointer">
                <ProfileAvatar src={t.avatar} alt={t.name} size="md" glow="brand" shape="cloud" />
                <span className="w-full truncate text-center text-[10px] font-bold text-zinc-600 dark:text-zinc-300">v/{t.name}</span>
              </button>
            ))}
          </div>

          <p className="mb-2 mt-4 text-xs font-bold uppercase tracking-wider text-zinc-500">Trending</p>
          <div className="space-y-1">
            {TRENDING.map((item) => (
              <button key={item} type="button" onClick={() => pick(item)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-bold text-app-black dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                <TrendingUp className="h-4 w-4 text-zinc-500" />
                {item}
              </button>
            ))}
          </div>

          {tribes.length > 0 && (
            <>
              <p className="mb-2 mt-4 text-xs font-bold uppercase tracking-wider text-zinc-500">Trending Communities</p>
              <div className="space-y-1">
                {tribes.slice(0, 4).map((t) => (
                  <button key={t.id} type="button" onClick={() => pick(t.name)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-bold text-app-black dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                    <ProfileAvatar src={t.avatar} alt={t.name} size="xs" glow="brand" shape="cloud" />
                    <span className="truncate">v/{t.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
