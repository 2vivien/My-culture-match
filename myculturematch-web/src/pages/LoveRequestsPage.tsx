import type { FC } from 'react';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, Info } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { Dialog } from '@/src/components/ui/Dialog';
import { loveService, LOVE_REQUEST_PREFIX } from '@/src/services/loveService';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';
import { navigate } from '@/src/lib/router';

type ExampleRequest = { id: string; name: string; age: number; country: string; bio: string; score: number; reasons: string[] };

/** Exemples de demandes Love : montre comment une demande s'affiche. */
const EXAMPLES: ExampleRequest[] = [
  {
    id: 'example-amina', name: 'Amina Diallo', age: 26, country: 'Sénégal', bio: 'Danse et poésie', score: 88,
    reasons: ['Valeurs et langues communes', 'Intérêt pour laCulture et la danse', 'Dans une région proche de la vôtre'],
  },
  {
    id: 'example-kofi', name: 'Kofi Mensah', age: 29, country: 'Ghana', bio: 'Tisserand, conteur', score: 91,
    reasons: ['Goals relationship sérieux', 'Langues et traditions partagées', 'Actif récemment près de vous'],
  },
];

/** Demandes Love reçues : accepter ou ouvrir le profil pour comprendre le match. */
export const LoveRequestsPage: FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const queryClient = useQueryClient();
  const { setSelectedProfileUserId } = useAppStore();
  const { setActiveTab } = useUIStore();
  const [why, setWhy] = useState<ExampleRequest | null>(null);
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['love', 'requests'],
    queryFn: loveService.getRequests,
    staleTime: 30_000,
  });

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['love', 'requests'] });
  const accept = useMutation({ mutationFn: (id: string) => loveService.acceptRequest(id), onSuccess: invalidate });

  const openProfile = (id: string) => {
    const realId = id.startsWith(LOVE_REQUEST_PREFIX) ? id.slice(LOVE_REQUEST_PREFIX.length) : id;
    if (id.startsWith('example-')) return;
    setSelectedProfileUserId(realId);
    setActiveTab('Profil');
  };

  const row = (key: string, name: string, age: number | undefined, subtitle: string, score: number, reasons: string[], id: string) => (
    <div key={key} className="flex items-center gap-3 border-b border-app-border px-4 py-3 last:border-0">
      <button type="button" onClick={() => openProfile(id)} className="shrink-0 cursor-pointer"><ProfileAvatar src={null} alt={name} size="sm" glow="none" /></button>
      <button type="button" onClick={() => openProfile(id)} className="min-w-0 flex-1 text-left cursor-pointer">
        <p className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-100">{name}{age ? `, ${age}` : ''}</p>
        <p className="truncate text-xs text-zinc-500">{subtitle}{score ? ` · ${score}% d’affinité` : ''}</p>
      </button>
      <button type="button" onClick={() => setWhy({ id: key, name, age: age ?? 0, country: '', bio: subtitle, score, reasons })} aria-label={`Pourquoi ce match avec ${name} ?`} title="Pourquoi ce match ?" className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"><Info className="h-4 w-4" /></button>
      <button type="button" onClick={() => { if (!id.startsWith('example-')) accept.mutate(id); }} aria-label={`Accepter ${name}`} title="Accepter" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0095F6] text-white hover:bg-[#1877F2]"><Check className="h-4 w-4" /></button>
    </div>
  );

  return (
    <div className={`${embedded ? 'flex min-w-0 flex-1 flex-col' : 'flex-1 mx-auto w-full max-w-3xl h-full'} overflow-y-auto hide-scrollbar pb-10 select-none`}>
      <div className="mb-5 flex items-center gap-3">
        {!embedded && <button type="button" onClick={() => navigate('Love')} aria-label="Retour" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"><ChevronLeft className="h-5 w-5" /></button>}
        <div>
          <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-100">Demandes Love</h1>
          <p className="text-xs text-zinc-500">Exemples et demandes reçues</p>
        </div>
      </div>

      <section className="mb-6">
        <h2 className="mb-2 px-1 text-xs font-black uppercase tracking-wider text-zinc-500">Exemples de demandes</h2>
        <div className="overflow-hidden rounded-2xl border border-app-border bg-white dark:bg-zinc-950">
          {EXAMPLES.map((p) => row(p.id, p.name, p.age, `${p.bio} · ${p.country}`, p.score, p.reasons, p.id))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 px-1 text-xs font-black uppercase tracking-wider text-zinc-500">Demandes reçues</h2>
        {isLoading ? (
          <p className="py-10 text-center text-sm text-zinc-500">Chargement…</p>
        ) : requests.length === 0 ? (
          <p className="rounded-2xl border border-app-border bg-zinc-50 px-4 py-8 text-center text-xs text-zinc-500 dark:bg-zinc-900/40">Aucune demande reçue pour le moment.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-app-border bg-white dark:bg-zinc-950">
            {requests.map((person) => row(person.id, person.name, person.age, person.interests?.[0] ?? person.country ?? 'Profil Love', person.matchScore, ['Valeurs et langues communes', 'Profil culturel proche du vôtre', 'Intérêt réciproque récent'], person.id))}
          </div>
        )}
      </section>

      <AnimatePresence>{why && <Dialog onClose={() => setWhy(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" label={`Pourquoi ce match avec ${why.name}`}>
        <motion.div initial={{ y: 20 }} animate={{ y: 0 }} className="max-h-[80%] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-950">
          <div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Pourquoi ce match ?</p><h2 className="mt-1 text-lg font-black text-zinc-900 dark:text-white">{why.name}{why.age ? `, ${why.age}` : ''}</h2></div><button type="button" onClick={() => setWhy(null)} aria-label="Fermer" className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">×</button></div>
          <p className="mt-2 text-xs text-zinc-500">{why.score}% d’affinité</p>
          <ul className="mt-4 space-y-2">{why.reasons.map((reason) => <li key={reason} className="flex items-start gap-2 rounded-xl bg-zinc-100 px-3 py-2 text-sm text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0095F6]" />{reason}</li>)}</ul>
        </motion.div>
      </Dialog>}</AnimatePresence>
    </div>
  );
};
