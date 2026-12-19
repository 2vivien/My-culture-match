import React, { useState } from 'react';
import { X } from 'lucide-react';
import { MapAvatar } from './friends/MapAvatar';
import { formatRelativeTime } from '@/src/lib/relativeTime';
import type { LocationCheckin } from '@/src/services/locationCheckinsService';

interface FriendsDrawerProps { checkins: LocationCheckin[]; onSelect: (c: LocationCheckin) => void; onClose: () => void }

/** Tiroir du bas des amis sur la carte (façon Instagram) : filtre texte local sur le nom, mêmes données que les marqueurs. */
export const FriendsDrawer: React.FC<FriendsDrawerProps> = ({ checkins, onSelect, onClose }) => {
  const [query, setQuery] = useState('');
  const filtered = checkins.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="absolute inset-0 z-40 bg-black/50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="absolute inset-x-0 bottom-0 max-h-[70%] overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white p-5 pb-6 shadow-2xl dark:bg-zinc-950">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-black">Amis sur la carte</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-800"><X className="h-4 w-4" /></button>
        </div>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un ami..." aria-label="Rechercher un ami..." className="mt-3 w-full rounded-full bg-zinc-100 px-4 py-2.5 text-sm font-semibold outline-none dark:bg-zinc-900" />
        <div className="mt-3 space-y-1">
          {checkins.length === 0 && <p className="py-6 text-center text-sm text-zinc-500">Aucune personne à proximité</p>}
          {checkins.length > 0 && filtered.length === 0 && <p className="py-6 text-center text-sm text-zinc-500">Aucun résultat pour cette recherche</p>}
          {filtered.map((c) => (
            <button key={c.userId} type="button" onClick={() => onSelect(c)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900">
              <MapAvatar name={c.name} avatar={c.avatar} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{c.name}</span>
                {c.note && <span className="block truncate text-xs text-zinc-500">{c.note}</span>}
              </span>
              <span className="shrink-0 text-xs font-bold text-zinc-400">{formatRelativeTime(c.updatedAt)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
