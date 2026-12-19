import React, { useEffect, useState } from 'react';
import { Check, Loader2, Search } from 'lucide-react';
import { locationCheckinsService, type CloseFriendEntry } from '@/src/services/locationCheckinsService';

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';

export const CloseFriendsList: React.FC = () => {
  const [entries, setEntries] = useState<CloseFriendEntry[]>([]); const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    locationCheckinsService.listCloseFriends().then(async (l) => {
      if (!alive) return;
      let all = l;
      if (import.meta.env.DEV) { try { const { buildDevMockCheckins } = await import('./friends/devMockFriends'); const seen = new Set(all.map((e) => e.userId)); all = [...all, ...buildDevMockCheckins({ lat: 0, lon: 0 }).filter((m) => !seen.has(m.userId)).map((m) => ({ userId: m.userId, name: m.name, username: m.username, avatar: m.avatar, isCloseFriend: !!m.isCloseFriendsOnly }))]; } catch { /* mocks indisponibles */ } }
      setEntries(all);
    }).catch(() => { if (alive) setError('Impossible de charger la liste pour le moment.'); }).finally(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, []);
  const flip = (userId: string, value: boolean) => setEntries((prev) => prev.map((e) => (e.userId === userId ? { ...e, isCloseFriend: value } : e)));
  const toggle = (entry: CloseFriendEntry) => {
    const next = !entry.isCloseFriend; setError(''); flip(entry.userId, next); if (entry.userId.startsWith('mock-')) return;
    void (next ? locationCheckinsService.addCloseFriend(entry.userId) : locationCheckinsService.removeCloseFriend(entry.userId)).catch(() => { flip(entry.userId, entry.isCloseFriend); setError('La modification n’a pas pu être enregistrée. Réessaie.'); });
  };
  const checkedCount = entries.filter((e) => e.isCloseFriend).length; const q = query.trim().toLowerCase();
  const filtered = q ? entries.filter((e) => e.name.toLowerCase().includes(q) || e.username.toLowerCase().includes(q)) : entries; const checked = filtered.filter((e) => e.isCloseFriend); const unchecked = filtered.filter((e) => !e.isCloseFriend);
  const row = (p: CloseFriendEntry) => (
    <li key={p.userId}><button type="button" role="checkbox" aria-checked={p.isCloseFriend} onClick={() => toggle(p)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900 text-[11px] font-black${p.isCloseFriend ? ' ring-2 ring-emerald-400' : ''}`}>{p.avatar ? <img src={p.avatar} alt="" className="h-full w-full object-cover" /> : initials(p.name)}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{p.name}</span><span className="block truncate text-xs text-zinc-500">@{p.username}</span></span>
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${p.isCloseFriend ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-black' : 'border-zinc-300 dark:border-zinc-700'}`}>{p.isCloseFriend && <Check className="h-3.5 w-3.5" />}</span>
    </button></li>
  );
  return (
    <div className="mt-3">
      <p className="rounded-2xl bg-zinc-100 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-600 dark:text-zinc-300">Seul vous voyez cette liste. Vos amis ne sont pas prevenus quand vous les ajoutez ou les retirez.</p>
      <p className="mt-3 text-xs font-black">Modifier ma liste d'amis proches ({checkedCount})</p><p className="mt-1 text-xs text-zinc-500">Amis mutuels : coche ceux que tu veux mettre en amis proches. Tu peux aussi décocher.</p>
      <div className="relative mt-2"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un ami..." aria-label="Rechercher un ami" className="w-full rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 py-2.5 pl-9 pr-3 text-sm outline-none" /></div>
      {!loaded ? <div className="mt-3 flex items-center gap-2 text-xs text-zinc-500"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</div> : entries.length === 0 ? <p className="mt-2 text-xs text-zinc-500">Aucun ami mutuel à choisir.</p> : filtered.length === 0 ? <p className="mt-2 text-xs text-zinc-500">Aucun résultat.</p> : (
        <>
          <p className="mt-3 text-xs font-black">Amis proches ({checked.length})</p>
          {checked.length === 0 ? <p className="mt-1 text-xs text-zinc-500">Aucun ami proche coché.</p> : <ul className="mt-2 max-h-56 divide-y divide-zinc-100 dark:divide-zinc-900 overflow-y-auto rounded-2xl border border-zinc-200 dark:border-zinc-800">{checked.map(row)}</ul>}
          <p className="mt-3 text-xs font-black">Amis mutuels ({unchecked.length})</p>
          {unchecked.length === 0 ? <p className="mt-1 text-xs text-zinc-500">Tous tes amis mutuels sont amis proches.</p> : <ul className="mt-2 max-h-56 divide-y divide-zinc-100 dark:divide-zinc-900 overflow-y-auto rounded-2xl border border-zinc-200 dark:border-zinc-800">{unchecked.map(row)}</ul>}
        </>
      )}
      {loaded && entries.length > 0 && checkedCount === 0 && <p className="mt-2 text-xs text-amber-600" role="status">Aucune personne cochée : personne ne verra ta position.</p>}{error && <p className="mt-2 text-xs font-bold text-red-600" role="alert">{error}</p>}
    </div>
  );
};
