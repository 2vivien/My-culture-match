import type { FC } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, X } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { loveService, LOVE_REQUEST_PREFIX } from '@/src/services/loveService';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';
import { navigate } from '@/src/lib/router';

/** Demandes Love reçues : accepter, refuser ou ouvrir le profil de la personne. */
export const LoveRequestsPage: FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const queryClient = useQueryClient();
  const { setSelectedProfileUserId } = useAppStore();
  const { setActiveTab } = useUIStore();
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['love', 'requests'],
    queryFn: loveService.getRequests,
    staleTime: 30_000,
  });

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['love', 'requests'] });
  const accept = useMutation({ mutationFn: (id: string) => loveService.acceptRequest(id), onSuccess: invalidate });
  const decline = useMutation({ mutationFn: (id: string) => loveService.declineRequest(id), onSuccess: invalidate });

  const openProfile = (id: string) => {
    setSelectedProfileUserId(id.startsWith(LOVE_REQUEST_PREFIX) ? id.slice(LOVE_REQUEST_PREFIX.length) : id);
    setActiveTab('Profil');
  };

  return (
    <div className={`${embedded ? 'flex min-w-0 flex-1 flex-col' : 'flex-1 mx-auto w-full max-w-3xl h-full'} overflow-y-auto hide-scrollbar pb-10 select-none`}>
      <div className="mb-5 flex items-center gap-3">
        {!embedded && <button type="button" onClick={() => navigate('Love')} aria-label="Retour" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"><ChevronLeft className="h-5 w-5" /></button>}
        <div>
          <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-100">Demandes Love</h1>
          <p className="text-xs text-zinc-500">Les personnes qui t’ont envoyé un intérêt</p>
        </div>
      </div>

      <div className="mb-4 rounded-xl border border-app-border bg-zinc-50 px-4 py-3 text-xs leading-5 text-zinc-600 dark:bg-zinc-900/40 dark:text-zinc-300">
        <p><span className="font-bold">Accepter</span> : tu formes un couple Love et la conversation s’ouvre immédiatement.</p>
        <p><span className="font-bold">Refuser</span> : la demande disparaît, sans notification envoyée à l’autre personne.</p>
        <p>Touche le nom ou l’avatar pour voir le profil complet avant de décider.</p>
      </div>

      {isLoading ? (
        <p className="py-16 text-center text-sm text-zinc-500">Chargement…</p>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-app-border bg-zinc-50 px-5 py-12 text-center dark:bg-zinc-900/40">
          <p className="text-sm font-bold text-zinc-700 dark:text-zinc-200">Aucune demande pour le moment.</p>
          <p className="mt-1 text-xs text-zinc-500">Elles apparaîtront ici quand quelqu’un s’intéressera à toi.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-app-border bg-white dark:bg-zinc-950">
          {requests.map((person) => (
            <div key={person.id} className="flex items-center gap-3 border-b border-app-border px-4 py-3 last:border-0">
              <button type="button" onClick={() => openProfile(person.id)} className="shrink-0 cursor-pointer"><ProfileAvatar src={person.avatar} alt={person.name} size="sm" glow="none" /></button>
              <button type="button" onClick={() => openProfile(person.id)} className="min-w-0 flex-1 text-left cursor-pointer">
                <p className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-100">{person.name}{person.age ? `, ${person.age}` : ''}</p>
                <p className="truncate text-xs text-zinc-500">{person.interests?.[0] ?? person.country ?? 'Profil Love'}{person.matchScore ? ` · ${person.matchScore}% d’affinité` : ''}</p>
              </button>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => accept.mutate(person.id)} aria-label={`Accepter ${person.name}`} className="flex items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-2 text-xs font-bold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"><Check className="h-4 w-4" /> Accepter</button>
                <button type="button" onClick={() => decline.mutate(person.id)} aria-label={`Refuser ${person.name}`} className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"><X className="h-4 w-4" /> Refuser</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
