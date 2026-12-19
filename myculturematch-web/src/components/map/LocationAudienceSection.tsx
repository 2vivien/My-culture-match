import React, { useEffect, useMemo, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { api } from '@/src/services/api';
import { apiErrorMessage } from '@/src/lib/apiErrors';
import { followService } from '@/src/services/followService';
import { useAppStore } from '@/src/stores/useAppStore';
import { PeopleListPickerPopup } from './PeopleListPickerPopup';
import { AnimatePresence } from 'framer-motion';
import { locationCheckinsService, type CloseFriendEntry } from '@/src/services/locationCheckinsService';

export type AudienceMode = 'default' | 'selected' | 'except';

interface FollowedUser {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

interface Props {
  mode: AudienceMode;
  /** Appelé après enregistrement : le parent recharge ses réglages et son audience. */
  onSaved: () => void | Promise<void>;
}

const MODES: Array<{ value: AudienceMode; label: string; hint: string }> = [
  { value: 'selected', label: 'Ces personnes seulement', hint: 'Seuls tes amis mutuels cochés (tes amis proches) voient ta position.' },
  { value: 'except', label: 'Tous mes amis sauf…', hint: 'Tes amis mutuels voient ta présence, sauf les personnes cochées.' },
];

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

const isAudienceMode = (value: unknown): value is AudienceMode =>
  value === 'default' || value === 'selected' || value === 'except';

const sameIds = (a: Set<string>, b: Set<string>): boolean =>
  a.size === b.size && [...a].every((id) => b.has(id));

interface AudienceState {
  mode: AudienceMode;
  ids: string[];
}

/** Accepte l'état relu par l'API atomique ({settings, audience}) comme la relecture GET ({members}). */
function parseState(payload: unknown, fallbackMode: AudienceMode): AudienceState {
  if (!payload || typeof payload !== 'object') return { mode: fallbackMode, ids: [] };
  const p = payload as Record<string, unknown>;
  const settings = p.settings as Record<string, unknown> | undefined;
  const mode = settings?.audienceMode ?? p.mode;
  const rawAudience = p.audience ?? p.members;
  const members = Array.isArray(rawAudience)
    ? rawAudience
    : (rawAudience as { members?: unknown } | null | undefined)?.members;
  const ids = Array.isArray(members)
    ? members.map((m) => (m as { id?: unknown }).id).filter((id): id is string => typeof id === 'string')
    : [];
  return { mode: isAudienceMode(mode) && mode !== 'default' ? mode : fallbackMode === 'default' ? 'selected' : fallbackMode, ids };
}

/**
 * Choix de l'audience de partage de position : mode + liste de personnes suivies.
 * La liste ne contient que des suivis (le serveur le vérifie) ; « personne » reste prioritaire côté serveur.
 */
export const LocationAudienceSection: React.FC<Props> = ({ mode, onSaved }) => {
  const meId = useAppStore((s) => s.currentUser.id);
  const [draftMode, setDraftMode] = useState<AudienceMode>(mode === 'default' ? 'selected' : mode);
  const [serverMode, setServerMode] = useState<AudienceMode>(mode === 'default' ? 'selected' : mode);
  const [followed, setFollowed] = useState<FollowedUser[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [serverIds, setServerIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyState = (state: AudienceState) => {
    setServerMode(state.mode);
    setDraftMode(state.mode);
    const next = new Set(state.ids);
    setChosen(next);
    setServerIds(next);
  };

  useEffect(() => { const m = mode === 'default' ? 'selected' : mode; setDraftMode(m); setServerMode(m); }, [mode]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [fr, ar] = await Promise.allSettled([
        followService.getFollowing(meId),
        api.get<unknown>('/api/location/audience'),
      ]);
      if (cancelled) return;
      const followedList = fr.status === 'fulfilled' ? fr.value.items.map((u) => ({ id: u.id, name: u.name, username: u.username, avatar: u.avatar })) : [];
      if (fr.status === 'rejected' && mode !== 'selected') setError(apiErrorMessage(fr.reason, 'Impossible de charger les personnes suivies.'));
      if (import.meta.env.DEV) { try { const { buildDevMockCheckins } = await import('./friends/devMockFriends'); const seen = new Set(followedList.map((u) => u.id)); followedList.push(...buildDevMockCheckins({ lat: 0, lon: 0 }).filter((m) => !seen.has(m.userId)).map((m) => ({ id: m.userId, name: m.name, username: m.username, avatar: m.avatar }))); } catch { /* mocks indisponibles */ } }
      setFollowed(followedList);
      if (ar.status === 'fulfilled') applyState(parseState(ar.value, mode));
      else if (mode !== 'selected') setError(apiErrorMessage(ar.reason, 'Impossible de charger les réglages de confidentialité.'));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [meId]);

  const dirty = useMemo(() => draftMode !== serverMode || !sameIds(chosen, serverIds), [draftMode, serverMode, chosen, serverIds]);
  const [closeEntries, setCloseEntries] = useState<CloseFriendEntry[]>([]);
  const [closeError, setCloseError] = useState('');
  const [picker, setPicker] = useState<null | 'selected' | 'except' | 'proches' | 'mutuels'>(null);
  const [searchQuery, setSearchQuery] = useState(''); const [searchEntries, setSearchEntries] = useState<CloseFriendEntry[] | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      let all: CloseFriendEntry[] = [];
      try { all = await locationCheckinsService.listCloseFriends(); } catch { if (alive) setCloseError('Impossible de charger la liste pour le moment.'); }
      if (!alive) return;
      if (import.meta.env.DEV) { try { const { buildDevMockCheckins } = await import('./friends/devMockFriends'); const seen = new Set(all.map((e) => e.userId)); all = [...all, ...buildDevMockCheckins({ lat: 0, lon: 0 }).filter((m) => !seen.has(m.userId)).map((m) => ({ userId: m.userId, name: m.name, username: m.username, avatar: m.avatar, isCloseFriend: !!m.isCloseFriendsOnly }))]; } catch { /* mocks indisponibles */ } }
      setCloseEntries(all);
    })();
    return () => { alive = false; };
  }, []);
  const flipClose = (userId: string, value: boolean) => setCloseEntries((prev) => prev.map((e) => (e.userId === userId ? { ...e, isCloseFriend: value } : e)));
  const flipSearch = (userId: string, value: boolean) => setSearchEntries((prev) => (prev ? prev.map((e) => (e.userId === userId ? { ...e, isCloseFriend: value } : e)) : prev));
  const toggleClose = (entry: CloseFriendEntry) => {
    const next = !entry.isCloseFriend; setCloseError(''); flipClose(entry.userId, next); flipSearch(entry.userId, next); if (entry.userId.startsWith('mock-')) return;
    void (next ? locationCheckinsService.addCloseFriend(entry.userId) : locationCheckinsService.removeCloseFriend(entry.userId)).catch(() => { flipClose(entry.userId, entry.isCloseFriend); setCloseError('La modification n’a pas pu être enregistrée. Réessaie.'); });
  };

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  /** Relit l'état réel après un échec : on n'affiche jamais un succès supposé. */
  const reloadState = async () => {
    try {
      const [s, a] = await Promise.all([
        api.get<{ settings?: { audienceMode?: AudienceMode } }>('/api/location/settings'),
        api.get<unknown>('/api/location/audience'),
      ]);
      applyState(parseState({ settings: s.settings, audience: a }, serverMode));
    } catch {
      // Le message d'échec de l'enregistrement reste affiché tel quel.
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const response: unknown = await api.put('/api/location/audience', { mode: draftMode, userIds: [...chosen].filter((id) => !id.startsWith('mock-')) });
      if (response && typeof response === 'object' && ('settings' in response || 'audience' in response)) {
        applyState(parseState(response, draftMode));
      } else {
        await reloadState();
      }
      await onSaved();
    } catch (e) {
      setError(apiErrorMessage(e, 'Enregistrement impossible. Réessaie.'));
      await reloadState();
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (picker !== 'mutuels') { setSearchEntries(null); return; }
    const q = searchQuery.trim();
    if (!q) { setSearchEntries(null); return; }
    let alive = true;
    const t = setTimeout(async () => {
      try { const r = await locationCheckinsService.listCloseFriends(q); if (alive) setSearchEntries(r); } catch { if (alive) setSearchEntries([]); }
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [searchQuery, picker]);
  const checkedCount = closeEntries.filter((e) => e.isCloseFriend).length;
  const pickerRows = picker === 'selected' || picker === 'except'
    ? [...followed.map((p) => ({ id: p.id, name: p.name, username: p.username, avatar: p.avatar, checked: chosen.has(p.id) })), ...closeEntries.filter((e) => !followed.some((p) => p.id === e.userId)).map((e) => ({ id: e.userId, name: e.name, username: e.username, avatar: e.avatar, checked: chosen.has(e.userId) }))]
    : (picker === 'proches' ? closeEntries.filter((e) => e.isCloseFriend) : (searchQuery.trim() && searchEntries !== null ? searchEntries : closeEntries.filter((e) => !e.isCloseFriend))).map((e) => ({ id: e.userId, name: e.name, username: e.username, avatar: e.avatar, checked: e.isCloseFriend }));
  const pickerMeta = picker === 'selected' ? { title: 'Personnes de MyCultureMatch', hint: 'Noms d\'amis, followers, following : coche ceux que tu veux.' } : picker === 'except' ? { title: 'Tous mes amis sauf…', hint: MODES[1].hint } : picker === 'proches' ? { title: 'Amis proches', hint: 'Tes amis proches cochés voient ta position quand tu publies en amis proches.' } : { title: 'Amis mutuels', hint: 'Amis mutuels : coche ceux que tu veux mettre en amis proches. Ça peut être des personnes que tu suis ou même tout le monde. Tu peux aussi décocher.' };
  const togglePicker = (id: string) => {
    if (picker === 'selected' || picker === 'except') { toggle(id); return; }
    const entry = (closeEntries.find((e) => e.userId === id) ?? searchEntries?.find((e) => e.userId === id));
    if (entry) toggleClose(entry);
  };

  return (
    <section className="mt-6" aria-labelledby="audience-title">
      <h3 id="audience-title" className="text-sm font-black">Qui voit ma position ?</h3>
      <p className="text-xs text-zinc-500 mt-1">Choisis des personnes précises parmi celles que tu suis.</p>


      <div className="mt-3 space-y-2">
        <button type="button" onClick={() => { setDraftMode('selected'); setPicker('selected'); }} className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 text-left"><b className="text-sm">Personnes de MyCultureMatch ({closeEntries.length})</b><p className="mt-0.5 text-xs text-zinc-500">Noms d'amis, followers, following : coche ceux que tu veux.</p></button>
        <button type="button" onClick={() => { setDraftMode('except'); setPicker('except'); }} className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 text-left"><b className="text-sm">Tous mes amis sauf…</b><p className="mt-0.5 text-xs text-zinc-500">{MODES[1].hint}</p></button>
        <button type="button" onClick={() => setPicker('proches')} className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 text-left"><b className="text-sm">Amis proches ({checkedCount})</b><p className="mt-0.5 text-xs text-zinc-500">Tes amis proches cochés.</p></button>
        <button type="button" onClick={() => setPicker('mutuels')} className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 text-left"><b className="text-sm">Amis mutuels ({closeEntries.length})</b><p className="mt-0.5 text-xs text-zinc-500">Ça peut être des personnes que tu suis, ou même tout le monde.</p></button>
      </div>
      <AnimatePresence>{picker && <PeopleListPickerPopup title={pickerMeta.title} hint={pickerMeta.hint} secret={picker === 'proches' || picker === 'mutuels'} rows={pickerRows} loading={loading} query={searchQuery} onQueryChange={setSearchQuery} error={picker === 'proches' || picker === 'mutuels' ? closeError : undefined} onToggle={togglePicker} onClose={() => { setPicker(null); setSearchQuery(''); setSearchEntries(null); }} />}</AnimatePresence>

      {error && <p className="mt-2 text-xs text-red-600" role="alert">{error}</p>}

      <button
        type="button"
        onClick={save}
        disabled={saving || !dirty}
        className="mt-4 w-full py-3 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black text-sm font-black disabled:opacity-40"
      >
        {saving ? 'Enregistrement…' : 'Enregistrer l’audience'}
      </button>
    </section>
  );
};
