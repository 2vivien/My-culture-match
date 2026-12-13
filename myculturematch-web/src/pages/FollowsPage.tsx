import { useState } from 'react';
import { ChevronLeft, UserRoundPlus, X } from 'lucide-react';
import { ProfileAvatar, resolveCountryFlag } from '@/src/components/ui/ProfileAvatar';
import { flagCode } from '@/src/pages/LoveRequestsPage';
import { FollowButton } from '@/src/components/follows/FollowButton';
import { useFollowActions, useFollowRequests, useFollowState, useFollowSuggestions } from '@/src/hooks/useFollows';
import { useAppStore } from '@/src/stores/useAppStore';
import { navigate } from '@/src/lib/router';
import type { FollowUser } from '@/src/services/followService';

/** Champs optionnels du DTO de suggestion : `reason` est déjà typé par FollowUser. */
type ReasonedUser = FollowUser & {
  reasons?: readonly string[];
  signals?: { label?: unknown } | null;
};

/** Raison fournie par le backend : reason → reasons[0] → label de signals → amis en commun → ''. */
const reasonFor = (user: ReasonedUser): string => {
  const signalLabel = user.signals?.label;
  const provided = [user.reason, user.reasons?.[0], typeof signalLabel === 'string' ? signalLabel : undefined]
    .find((value): value is string => Boolean(value?.trim()));
  if (provided) return provided.trim();
  // Signal « graphe » : libellé dérivé des champs backend, jamais de texte inventé.
  if (!user.mutualUsername || user.mutualCount === 0) return '';
  return `Suivi(e) par @${user.mutualUsername}${user.mutualCount > 1 ? ` et ${user.mutualCount - 1} autres` : ''}`;
};

/** Page complète : demandes d'abonnement + suggestions + confidentialité du compte. */
export const FollowsPage = () => {
  const { currentUser } = useAppStore();
  const requestsQuery = useFollowRequests();
  const suggestionsQuery = useFollowSuggestions();
  const ownState = useFollowState(currentUser.id);
  const { acceptAsync, decline, dismiss, setPrivacy } = useFollowActions();
  const [accepted, setAccepted] = useState<FollowUser[]>([]);
  const [view, setView] = useState<'requests' | 'suggestions'>('suggestions');

  const requests = requestsQuery.data?.requests ?? [];
  const suggestions = suggestionsQuery.data?.suggestions ?? [];

  const handleAccept = async (user: FollowUser) => {
    setAccepted((prev) => [...prev.filter((u) => u.id !== user.id), user]);
    try { await acceptAsync(user.id); } catch { setAccepted((prev) => prev.filter((u) => u.id !== user.id)); }
  };

  return (
    <main className="flex-1 max-w-3xl mx-auto w-full h-full overflow-y-auto hide-scrollbar pb-10">
      <div className="mb-5 flex items-center gap-3">
        <button type="button" onClick={() => navigate('Notifications')} className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer" title="Retour">
          <ChevronLeft className="h-5 w-5 text-app-black dark:text-zinc-100" />
        </button>
        <div>
          <h1 className="text-2xl font-black tracking-tight text-app-black dark:text-zinc-100">Abonnements</h1>
          <p className="text-xs text-zinc-500">Demandes d’abonnement et suggestions</p>
        </div>
      </div>

      <label className="mb-6 flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 cursor-pointer">
        <span>
          <span className="block text-sm font-bold text-app-black dark:text-zinc-100">Compte privé</span>
          <span className="block text-xs text-zinc-500">Les nouvelles demandes nécessitent votre approbation</span>
        </span>
        <input
          type="checkbox"
          checked={Boolean(ownState.data?.isPrivate)}
          onChange={(e) => setPrivacy(e.target.checked)}
          className="h-4 w-4 accent-[#0095F6]"
        />
      </label>

      <div className="mb-6 flex items-center border-b border-zinc-200 dark:border-zinc-800">
        <button type="button" onClick={() => setView('suggestions')} className={`px-4 py-3 text-sm font-black transition-colors ${view === 'suggestions' ? 'text-app-black dark:text-white' : 'text-zinc-400'}`}>
          Suggestions
        </button>
        <span className="h-5 w-px bg-zinc-300 dark:bg-zinc-700" aria-hidden="true" />
        <button type="button" onClick={() => setView('requests')} className={`flex items-center gap-2 px-4 py-3 text-sm font-black transition-colors ${view === 'requests' ? 'text-app-black dark:text-white' : 'text-zinc-400'}`}>
          Demandes
          {requests.length > 0 && <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black leading-[18px] text-white">{requests.length > 99 ? '99+' : requests.length}</span>}
        </button>
      </div>

      {view === 'requests' && <section className="mb-7">
        <h2 className="mb-2 px-1 text-sm font-black text-app-black dark:text-zinc-100">
          Demandes d’abonnement {requests.length > 0 && <span className="text-zinc-400">({requests.length})</span>}
        </h2>
        {requests.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 px-5 py-8 text-center">
            <UserRoundPlus className="mx-auto mb-2 h-6 w-6 text-zinc-400" />
            <p className="text-sm font-bold text-zinc-600 dark:text-zinc-300">Aucune demande en attente</p>
            <p className="mt-1 text-xs text-zinc-500">Les demandes d’abonnement apparaîtront ici.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
            {requests.map((user) => (
              <div key={user.id} className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 px-4 py-3 last:border-0">
                <button type="button" onClick={() => navigate('Profil', user.id)} className="cursor-pointer"><ProfileAvatar src={user.avatar ?? undefined} alt={user.name} size="md" glow="none" shape="cloud" countryCode={flagCode(user.country) ?? undefined} countryFlag={resolveCountryFlag(user.country)} /></button>
                <button type="button" onClick={() => navigate('Profil', user.id)} className="min-w-0 flex-1 text-left cursor-pointer">
                  <p className="truncate text-sm font-bold text-app-black dark:text-zinc-100">{user.username}</p>
                  <p className="truncate text-xs text-zinc-500">{user.name}</p>
                  <p className="truncate text-[11px] text-zinc-400">{reasonFor(user)}</p>
                </button>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => void handleAccept(user)} className="rounded-lg bg-[#0095F6] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1877F2] cursor-pointer">Confirmer</button>
                  <button type="button" onClick={() => decline(user.id)} className="rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 text-xs font-bold text-app-black dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer">Supprimer</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {accepted.length > 0 && (
          <div className="mt-2 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
            {accepted.map((user) => (
              <div key={user.id} className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 px-4 py-3 last:border-0">
                <button type="button" onClick={() => navigate('Profil', user.id)} className="cursor-pointer"><ProfileAvatar src={user.avatar ?? undefined} alt={user.name} size="md" glow="none" shape="cloud" countryCode={flagCode(user.country) ?? undefined} countryFlag={resolveCountryFlag(user.country)} /></button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-app-black dark:text-zinc-100">{user.username}</p>
                  <p className="truncate text-xs text-zinc-500">{user.name}</p>
                </div>
                <FollowButton targetId={user.id} status={user.myFollowStatus ?? 'NONE'} isFollowingMe size="sm" />
              </div>
            ))}
          </div>
        )}
      </section>

      }
      {view === 'suggestions' && <section>
        <h2 className="mb-2 px-1 text-sm font-black text-app-black dark:text-zinc-100">Suggestions pour vous</h2>
        {suggestions.length === 0 ? (
          <p className="rounded-xl bg-zinc-50 dark:bg-zinc-900/50 px-5 py-8 text-center text-sm text-zinc-500">Aucune suggestion pour le moment.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
            {suggestions.map((user) => (
              <div key={user.id} className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 px-4 py-3 last:border-0">
                <button type="button" onClick={() => navigate('Profil', user.id)} className="cursor-pointer"><ProfileAvatar src={user.avatar ?? undefined} alt={user.name} size="md" glow="none" shape="cloud" countryCode={flagCode(user.country) ?? undefined} countryFlag={resolveCountryFlag(user.country)} /></button>
                <button type="button" onClick={() => navigate('Profil', user.id)} className="min-w-0 flex-1 text-left cursor-pointer">
                  <p className="truncate text-sm font-bold text-app-black dark:text-zinc-100">{user.username}</p>
                  <p className="truncate text-[11px] text-zinc-500">{reasonFor(user)}</p>
                </button>
                <FollowButton targetId={user.id} status="NONE" isPrivate={user.isPrivate} size="sm" />
                <button type="button" onClick={() => dismiss(user.id)} title="Masquer" className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>}
    </main>
  );
};
