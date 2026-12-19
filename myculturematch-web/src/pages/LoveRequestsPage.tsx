import type { FC } from 'react';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, Info, X } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { ProfileAvatar, resolveCountryFlag } from '@/src/components/ui/ProfileAvatar';
import { LoveRequestInfoPopup } from '@/src/components/love/LoveRequestInfoPopup';
import { loveService, LOVE_REQUEST_PREFIX } from '@/src/services/loveService';
import type { LoveGlow, LoveSearchBreakdown } from '@/src/types/love';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';
import { navigate } from '@/src/lib/router';

type SampleRequest = {
  id: string;
  name: string;
  age: number;
  country: string;
  bio: string;
  score: number;
  receivedAt: string;
  glow: LoveGlow;
  languages: string[];
  values: string[];
  origin?: { country?: string; region?: string; city?: string; ethnicity?: string };
  distanceKm?: number;
  breakdown?: LoveSearchBreakdown;
};

/** Demandes de démonstration (dev uniquement), affichées à part avec scores illustratifs. */
const SAMPLES: SampleRequest[] = [
  { id: 'sample-amina', name: 'Amina Diallo', age: 26, country: 'Sénégal', bio: 'Danse et poésie', score: 88, receivedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), glow: 'violet', languages: ['Français', 'Wolof'], values: ['Famille', 'Danse', 'Partage'], origin: { country: 'Sénégal', region: 'Dakar', city: 'Dakar', ethnicity: 'Wolof' }, distanceKm: 3850, breakdown: { values: 82, goals: 70, language: 100, culture: 74, interests: 68 } },
  { id: 'sample-kofi', name: 'Kofi Mensah', age: 29, country: 'Ghana', bio: 'Tisserand, conteur', score: 91, receivedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), glow: 'turquoise', languages: ['Français', 'Anglais'], values: ['Famille', 'Musique', 'Travail'], origin: { country: 'Ghana' }, distanceKm: 5200, breakdown: { values: 80, goals: 75, language: 90, culture: 70, interests: 72 } },
  { id: 'sample-lea', name: 'Léa Martin', age: 25, country: 'France', bio: 'Musique et cuisine du monde', score: 82, receivedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), glow: 'amber' as LoveGlow, languages: ['Français', 'Anglais'], values: ['Voyage', 'Lecture', 'Famille'], origin: { country: 'France' }, distanceKm: 120, breakdown: { values: 78, goals: 68, language: 95, culture: 80, interests: 85 } },
  { id: 'sample-yuki', name: 'Stevian Yuki', age: 31, country: 'Japon', bio: 'Cérémonie du thé et synthés', score: 79, receivedAt: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString(), glow: 'blue', languages: ['Anglais', 'Japonais'], values: ['Musique', 'Cérémonie'], origin: { country: 'Japon' }, distanceKm: 2600, breakdown: { values: 85, goals: 60, language: 70, culture: 90, interests: 88 } },
];

const COUNTRY_CODES: Record<string, string> = {
  japon: 'jp', senegal: 'sn', 'sénégal': 'sn', ghana: 'gh', france: 'fr',
  benin: 'bj', 'bénin': 'bj', cameroun: 'cm', 'côte d’ivoire': 'ci', 'ivory coast': 'ci',
  'new zealand': 'nz', 'nouvelle-zélande': 'nz', jordan: 'jo', maroc: 'ma',
  brazil: 'br', brésil: 'br', usa: 'us', 'united states': 'us', uk: 'gb',
  canada: 'ca', australia: 'au', germany: 'de', allemagne: 'de', spain: 'es',
  espagne: 'es', italy: 'it', italie: 'it', 'south korea': 'kr', china: 'cn',
  inde: 'in', india: 'in', egypte: 'eg', egypt: 'eg', togo: 'tg', mali: 'ml',
  'burkina faso': 'bf', nigeria: 'ng', kenya: 'ke',
};

/** Code ISO à 2 lettres pour flagcdn, ou null si inconnu. */
export function flagCode(country?: string | null): string | null {
  if (!country) return null;
  const v = country.trim().toLowerCase();
  if (/^[a-z]{2}$/.test(v)) return v;
  return COUNTRY_CODES[v] ?? null;
}

/** « il y a 2 h », « 1 semaine », « 1 an »… */
function timeAgo(value?: string): string {
  if (!value) return 'Récemment';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `il y a ${days} j`;
  const weeks = Math.floor(days / 7);
  if (days < 30) return `il y a ${weeks} semaine${weeks > 1 ? 's' : ''}`;
  const months = Math.floor(days / 30);
  if (days < 365) return `il y a ${months} mois`;
  const years = Math.floor(days / 365);
  return `il y a ${years} an${years > 1 ? 's' : ''}`;
}

/** Demandes de démonstration comptées dans le badge de l'onglet Love (dev uniquement). */
export const LOVE_SAMPLE_REQUEST_COUNT = import.meta.env.DEV ? SAMPLES.length : 0;

export const LoveRequestsPage: FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const queryClient = useQueryClient();
  const { setSelectedProfileUserId } = useAppStore();
  const { setActiveTab } = useUIStore();
  const [why, setWhy] = useState<RowProps | null>(null);
  const [declined, setDeclined] = useState<string[]>([]);
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['love', 'requests'],
    queryFn: loveService.getRequests,
    staleTime: 30_000,
  });
  const { data: outgoing = [] } = useQuery({
    queryKey: ['love', 'outgoing-requests'],
    queryFn: loveService.getOutgoingRequests,
    staleTime: 30_000,
  });
  const [cancelled, setCancelled] = useState<string[]>([]);

  const accept = useMutation({
    mutationFn: (id: string) => loveService.acceptRequest(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['love', 'requests'] }),
  });

  const decline = useMutation({
    mutationFn: (id: string) => loveService.declineRequest(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['love', 'requests'] }),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => loveService.cancelRequest(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['love', 'outgoing-requests'] }),
  });

  const handleAccept = (item: RowProps) => {
    setDeclined((prev) => [...prev, item.id]);
    if (!item.sample) accept.mutate(item.id);
  };

  const handleDecline = (item: RowProps) => {
    setDeclined((prev) => [...prev, item.id]);
    if (!item.sample) decline.mutate(item.id);
  };

  const handleCancel = (id: string) => {
    setCancelled((prev) => [...prev, id]);
    cancel.mutate(id, { onError: () => setCancelled((prev) => prev.filter((x) => x !== id)) });
  };

  const openProfile = (id: string) => {
    if (id.startsWith('sample-')) return;
    const realId = id.startsWith(LOVE_REQUEST_PREFIX) ? id.slice(LOVE_REQUEST_PREFIX.length) : id;
    setSelectedProfileUserId(realId);
    setActiveTab('Profil');
  };

  type RowProps = {
    id: string; name: string; age?: number; subtitle: string; score: number;
    avatar: string | null; country?: string | null; glow: LoveGlow | undefined; receivedAt?: string;
    languages: string[]; values: string[]; origin?: { country?: string; region?: string; city?: string; ethnicity?: string }; sample: boolean;
    distanceKm?: number; breakdown?: LoveSearchBreakdown;
  };
  const Card: FC<{ item: RowProps }> = ({ item }) => {
    const color = item.glow ?? 'none';
    return (
      <article className="rounded-2xl border border-app-border bg-white p-3 dark:bg-zinc-950">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => openProfile(item.id)} className="shrink-0 cursor-pointer"><ProfileAvatar src={item.avatar ?? undefined} alt={item.name} size="md" glow={color} shape="cloud" countryCode={flagCode(item.country) ?? undefined} countryFlag={resolveCountryFlag(item.country)} /></button>
          <div className="min-w-0 flex-1 text-left">
            <button type="button" onClick={() => openProfile(item.id)} className="block max-w-full truncate text-sm font-bold text-zinc-900 hover:underline dark:text-zinc-100">{item.name}{item.age ? `, ${item.age}` : ''}</button>
            <p className="truncate text-xs text-zinc-500">{item.score ? `${item.score}% d’affinité` : ''}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-zinc-500">Reçue {timeAgo(item.receivedAt)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => setWhy(item)} aria-label={`Pourquoi cette demande pour ${item.name}`} title="Pourquoi cette demande" className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"><Info className="h-4 w-4" /></button>
            <button type="button" onClick={() => handleDecline(item)} aria-label={`Refuser ${item.name}`} title="Refuser" className="flex h-9 w-9 items-center justify-center rounded-full bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"><X className="h-4 w-4" /></button>
            <button type="button" onClick={() => handleAccept(item)} aria-label={`Accepter ${item.name}`} title="Accepter" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0095F6] text-white hover:bg-[#1877F2]"><Check className="h-4 w-4" /></button>
          </div>
        </div>
      </article>
    );
  };

  const OutgoingCard: FC<{ item: RowProps }> = ({ item }) => (
    <article className="rounded-2xl border border-app-border bg-white p-3 dark:bg-zinc-950">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => openProfile(item.id)} className="shrink-0 cursor-pointer"><ProfileAvatar src={item.avatar ?? undefined} alt={item.name} size="md" glow={item.glow ?? 'none'} shape="cloud" countryCode={flagCode(item.country) ?? undefined} countryFlag={resolveCountryFlag(item.country)} /></button>
        <div className="min-w-0 flex-1 text-left">
          <button type="button" onClick={() => openProfile(item.id)} className="block max-w-full truncate text-sm font-bold text-zinc-900 hover:underline dark:text-zinc-100">{item.name}{item.age ? `, ${item.age}` : ''}</button>
          <p className="truncate text-xs text-zinc-500">{item.score ? `${item.score}% d’affinité` : item.subtitle}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-zinc-500">Envoyée {timeAgo(item.receivedAt)} · en attente</p>
        </div>
        <button type="button" onClick={() => handleCancel(item.id)} disabled={cancel.isPending} aria-label={`Annuler la demande envoyée à ${item.name}`} className="shrink-0 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-950 dark:hover:bg-red-950/40">Annuler</button>
      </div>
    </article>
  );

  const realRows: RowProps[] = requests.map((p) => ({
    id: p.id, name: p.name, age: p.age, subtitle: p.interests?.[0] ?? p.country ?? 'Profil Love',
    score: p.matchScore, avatar: p.avatar, country: p.country, glow: p.glow, receivedAt: p.receivedAt,
    languages: p.sharedLanguages ?? [], values: p.sharedValues ?? [], origin: p.sharedOrigin, sample: false, distanceKm: p.distanceKm, breakdown: p.breakdown,
  }));
  const sampleRows: RowProps[] = import.meta.env.DEV ? SAMPLES.map((p) => ({
    id: p.id, name: p.name, age: p.age, subtitle: `${p.bio} · ${p.country}`, score: p.score,
    avatar: null, country: p.country, glow: p.glow, receivedAt: p.receivedAt, languages: p.languages, values: p.values, origin: p.origin, sample: true, distanceKm: p.distanceKm, breakdown: p.breakdown,
  })) : [];

  const outgoingRows: RowProps[] = outgoing.map((p) => ({
    id: p.id, name: p.name, age: p.age, subtitle: p.interests?.[0] ?? p.country ?? 'Profil Love',
    score: p.matchScore, avatar: p.avatar, country: p.country, glow: p.glow ?? 'none', receivedAt: p.sentAt ?? p.receivedAt,
    languages: p.sharedLanguages ?? [], values: p.sharedValues ?? [], origin: p.sharedOrigin, sample: false,
  }));

  return (
    <div className={`${embedded ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'flex-1 mx-auto w-full max-w-4xl h-full'} overflow-y-auto hide-scrollbar pb-10`}>
      <div className="mb-5 flex items-center gap-3">
        {!embedded && <button type="button" onClick={() => navigate('Love')} aria-label="Retour" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"><ChevronLeft className="h-5 w-5" /></button>}
        <div>
          <h1 className="text-2xl font-black tracking-tight text-zinc-500 dark:text-zinc-400">Demande reçue</h1>
        </div>
      </div>

      <section>
        {isLoading && realRows.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-500">Chargement…</p>
        ) : (
          <>
            {realRows.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {realRows.filter((row) => !declined.includes(row.id)).map((row) => <Card key={row.id} item={row} />)}
              </div>
            )}
            {sampleRows.length > 0 && (
              <>
                <p className="mb-2 mt-4 text-xs font-semibold text-zinc-500">Exemples (dev) - scores illustratifs, non issus du moteur</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {sampleRows.filter((row) => !declined.includes(row.id)).map((row) => <Card key={row.id} item={row} />)}
                </div>
              </>
            )}
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-1 text-lg font-black tracking-tight text-zinc-500 dark:text-zinc-400">Demandes envoyées</h2>
        <p className="mb-3 text-xs text-zinc-500">En attente de réponse - vous pouvez annuler une demande tant qu’elle n’a pas été acceptée.</p>
        {outgoingRows.filter((row) => !cancelled.includes(row.id)).length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {outgoingRows.filter((row) => !cancelled.includes(row.id)).map((row) => <OutgoingCard key={row.id} item={row} />)}
          </div>
        ) : (
          <p className="text-sm text-zinc-500">Aucune demande envoyée en attente.</p>
        )}
      </section>

      <AnimatePresence>{why && <LoveRequestInfoPopup name={why.name} age={why.age} country={why.country} score={why.score} distanceKm={why.distanceKm} breakdown={why.breakdown} languages={why.languages} values={why.values} origin={why.origin} onClose={() => setWhy(null)} />}</AnimatePresence>
    </div>
  );
};
