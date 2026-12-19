import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Search, X } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';

export interface PickerRow { id: string; name: string; username: string; avatar: string | null; checked: boolean }

interface Props { title: string; hint: string; secret?: boolean; rows: PickerRow[]; onToggle: (id: string) => void; onClose: () => void; error?: string; loading?: boolean; query?: string; onQueryChange?: (q: string) => void }

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';

export const PeopleListPickerPopup: React.FC<Props> = ({ title, hint, secret, rows, onToggle, onClose, error, loading, query: controlledQuery, onQueryChange }) => {
  const [localQuery, setLocalQuery] = useState(''); const query = controlledQuery ?? localQuery;
  const q = query.trim().toLowerCase();
  const filtered = q ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.username.toLowerCase().includes(q)) : rows;
  return (
    <Dialog onClose={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" label={title}>
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-[16px] bg-white p-5 shadow-2xl dark:bg-zinc-950">
        <div className="flex items-start justify-between gap-2"><h2 className="text-lg font-black">{title}</h2><button type="button" onClick={onClose} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800"><X className="h-4 w-4" /></button></div>
        <p className="mt-1 text-xs text-zinc-500">{hint}</p>
        {secret && <p className="mt-2 rounded-2xl bg-zinc-100 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-600 dark:text-zinc-300">Seul vous voyez cette liste. Vos amis ne sont pas prevenus quand vous les ajoutez ou les retirez.</p>}
        <div className="relative mt-3"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input value={query} onChange={(e) => { setLocalQuery(e.target.value); onQueryChange?.(e.target.value); }} placeholder="Rechercher un ami..." aria-label="Rechercher un ami" className="w-full rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 py-2.5 pl-9 pr-3 text-sm outline-none" /></div>
        {rows.length === 0 ? <p className="mt-3 text-xs text-zinc-500">{loading ? 'Chargement…' : 'Aucune personne de MyCultureMatch à choisir.'}</p> : filtered.length === 0 ? <p className="mt-3 text-xs text-zinc-500">Aucun résultat.</p> : (
          <ul className="mt-2 max-h-56 divide-y divide-zinc-100 dark:divide-zinc-900 overflow-y-auto rounded-2xl border border-zinc-200 dark:border-zinc-800">
            {filtered.map((p) => (
              <li key={p.id}><button type="button" role="checkbox" aria-checked={p.checked} onClick={() => onToggle(p.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900 text-[11px] font-black${p.checked ? ' ring-2 ring-emerald-400' : ''}`}>{p.avatar ? <img src={p.avatar} alt="" className="h-full w-full object-cover" /> : initials(p.name)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{p.name}</span><span className="block truncate text-xs text-zinc-500">@{p.username}</span></span>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${p.checked ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-black' : 'border-zinc-300 dark:border-zinc-700'}`}>{p.checked && <Check className="h-3.5 w-3.5" />}</span>
              </button></li>
            ))}
          </ul>
        )}
        {error && <p className="mt-2 text-xs font-bold text-red-600" role="alert">{error}</p>}
      </motion.div>
    </Dialog>
  );
};
