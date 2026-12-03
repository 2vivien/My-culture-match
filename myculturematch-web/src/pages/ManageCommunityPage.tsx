import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Search, ShieldCheck } from 'lucide-react';
import { useTribu } from '@/src/hooks/useTribu';
import { tribuService } from '@/src/services/tribuService';
import { navigate } from '@/src/lib/router';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';

type Tab = 'Profil' | 'Membres' | 'Demandes' | 'Activité';

/** Page de modération d'une communauté : réservée owner / modérateur. */
export const ManageCommunityPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { tribeInfo } = useTribu();
  const [tab, setTab] = useState<Tab>('Profil');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [socials, setSocials] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');

  React.useEffect(() => {
    if (tribeInfo) {
      setName(tribeInfo.name);
      setDescription(tribeInfo.description ?? '');
      setSocials(tribeInfo.socialLinks ?? {});
    }
  }, [tribeInfo]);

  const canManage = tribeInfo?.role === 'owner' || tribeInfo?.role === 'moderator';
  const isOwner = tribeInfo?.role === 'owner';

  const { data: joinRequests = [] } = useQuery({
    queryKey: ['tribu-join-requests', tribeInfo?.id],
    queryFn: () => tribuService.getJoinRequests(tribeInfo!.id),
    enabled: canManage && !!tribeInfo,
  });
  const { data: modRequests = [] } = useQuery({
    queryKey: ['tribe-mod-requests', tribeInfo?.id],
    queryFn: () => tribuService.getModeratorRequests(tribeInfo!.id),
    enabled: canManage && !!tribeInfo,
  });
  const { data: reports = [] } = useQuery({
    queryKey: ['tribe-reports', tribeInfo?.id],
    queryFn: () => tribuService.getReports(tribeInfo!.id),
    enabled: canManage && !!tribeInfo,
  });
  const { data: sanctions = [] } = useQuery({
    queryKey: ['tribe-sanctions', tribeInfo?.id],
    queryFn: () => tribuService.getSanctions(tribeInfo!.id),
    enabled: canManage && !!tribeInfo,
  });

  const refresh = () => queryClient.invalidateQueries();

  if (!canManage) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center gap-4">
        <ShieldCheck className="h-10 w-10 text-zinc-400" />
        <p className="text-sm font-bold text-zinc-500">Accès réservé aux modérateurs de cette communauté.</p>
      </main>
    );
  }

  const saveProfil = async () => {
    try {
      await tribuService.updateTribe(tribeInfo!.id, { name, description });
      setFeedback('Profil mis à jour.');
      refresh();
    } catch { setFeedback('Impossible de mettre à jour.'); }
  };

  const saveSocials = async () => {
    try {
      await tribuService.updateTribe(tribeInfo!.id, { socialLinks: socials });
      setFeedback('Liens sociaux enregistrés.');
      refresh();
    } catch { setFeedback('Impossible d’enregistrer les liens.'); }
  };

  return (
    <main className="flex-1 h-full overflow-y-auto hide-scrollbar mx-auto w-full max-w-5xl px-4 sm:px-8 py-6">
      <div className="mb-5 flex items-center gap-3">
        <button type="button" onClick={() => navigate('Tribu')} aria-label="Retour" className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-black">Manage community</h1>
          <p className="text-xs text-zinc-500">v/{tribeInfo?.name} · {tribeInfo?.role}</p>
        </div>
      </div>

      {feedback && <p className="mb-4 rounded-xl bg-zinc-100 dark:bg-zinc-800 px-4 py-3 text-sm font-bold">{feedback}</p>}

      <div className="mb-6 flex flex-wrap gap-2 border-b border-app-border pb-3">
        {(['Profil', 'Membres', 'Demandes', 'Activité'] as Tab[]).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-bold cursor-pointer ${tab === t ? 'bg-zinc-200 dark:bg-zinc-800 text-app-black dark:text-white' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}>{t}</button>
        ))}
      </div>

      {tab === 'Profil' && (
        <div className="space-y-6">
          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5 space-y-4">
            <h2 className="text-lg font-black">À propos</h2>
            <label className="block text-xs font-bold text-zinc-500 uppercase">Nom</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-app-border bg-zinc-50 dark:bg-zinc-950 px-4 py-3 outline-none" />
            <label className="block text-xs font-bold text-zinc-500 uppercase">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="w-full h-24 resize-none rounded-xl border border-app-border bg-zinc-50 dark:bg-zinc-950 px-4 py-3 outline-none" />
            {isOwner && <button type="button" onClick={() => void saveProfil()} className="rounded-full bg-zinc-200 border border-zinc-400 px-5 py-2.5 text-xs font-black cursor-pointer">Enregistrer</button>}
          </section>

          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
            <h2 className="mb-3 text-lg font-black">Liens sociaux</h2>
            {Object.keys(socials).length === 0 && <p className="mb-3 text-xs text-zinc-500">Aucun lien ajouté.</p>}
            <div className="space-y-2">
              {['instagram', 'x', 'site'].map((key) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="w-24 text-xs font-bold text-zinc-500">{key}</span>
                  <input value={socials[key] ?? ''} onChange={(e) => setSocials((p) => ({ ...p, [key]: e.target.value }))} placeholder="https://…" className="flex-1 rounded-xl border border-app-border bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm outline-none" />
                </div>
              ))}
            </div>
            <button type="button" onClick={() => void saveSocials()} className="mt-4 rounded-full bg-zinc-200 border border-zinc-400 px-5 py-2.5 text-xs font-black cursor-pointer">Enregistrer les liens</button>
          </section>
        </div>
      )}

      {tab === 'Membres' && (
        <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
          <h2 className="mb-3 text-lg font-black">Membres</h2>
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 px-4 py-2.5">
            <Search className="h-4 w-4 text-zinc-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un membre" className="flex-1 bg-transparent outline-none text-sm" />
          </div>
          {sanctions.length === 0 && <p className="text-xs text-zinc-500">Aucune sanction en cours.</p>}
          {sanctions.filter((s) => s.userId.toLowerCase().includes(search.toLowerCase())).map((s) => (
            <div key={s.userId} className="flex items-center justify-between border-b border-app-border py-3 text-sm last:border-0">
              <span className="font-bold">{s.userId}</span>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-bold">{s.kind}</span>
                <button type="button" onClick={() => { void tribuService.liftSanction(tribeInfo!.id, s.userId).then(refresh); }} className="rounded-full border border-zinc-400 px-3 py-1 text-[11px] font-bold cursor-pointer">Lever</button>
              </div>
            </div>
          ))}
          <div className="mt-4 border-t border-app-border pt-4">
            <p className="mb-2 text-xs font-bold text-zinc-500">Mettre en sanction</p>
            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ID du membre" className="rounded-xl border border-app-border px-4 py-2 text-sm outline-none" />
              <button type="button" onClick={() => { void tribuService.sanction(tribeInfo!.id, search, 'mute').then(refresh); }} className="rounded-full border border-zinc-400 px-4 py-2 text-xs font-bold cursor-pointer">Mute</button>
              <button type="button" onClick={() => { void tribuService.sanction(tribeInfo!.id, search, 'ban').then(refresh); }} className="rounded-full border border-zinc-400 px-4 py-2 text-xs font-bold cursor-pointer">Ban</button>
            </div>
          </div>
        </section>
      )}

      {tab === 'Demandes' && (
        <div className="space-y-6">
          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
            <h2 className="mb-3 text-lg font-black">Demandes d’adhésion</h2>
            {joinRequests.length === 0 && <p className="text-xs text-zinc-500">Aucune demande.</p>}
            {joinRequests.map((r) => {
              const id = (r as { userId?: string }).userId ?? (r as { id?: string }).id ?? '';
              return (
                <div key={id} className="flex items-center justify-between border-b border-app-border py-3 last:border-0">
                  <span className="text-sm font-bold">{(r as { name?: string }).name ?? id}</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { void tribuService.resolveJoinRequest(tribeInfo!.id, id, true).then(refresh); }} className="rounded-full bg-zinc-200 px-3 py-1.5 text-xs font-bold cursor-pointer">Accepter</button>
                    <button type="button" onClick={() => { void tribuService.resolveJoinRequest(tribeInfo!.id, id, false).then(refresh); }} className="rounded-full border border-zinc-400 px-3 py-1.5 text-xs font-bold cursor-pointer">Refuser</button>
                  </div>
                </div>
              );
            })}
          </section>
          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
            <h2 className="mb-3 text-lg font-black">Demandes de modérateur</h2>
            {modRequests.length === 0 && <p className="text-xs text-zinc-500">Aucune candidature.</p>}
            {modRequests.map((r) => (
              <div key={r.id} className="border-b border-app-border py-3 last:border-0">
                <p className="text-sm font-bold">{r.name}</p>
                <p className="text-xs text-zinc-500">{r.comment}</p>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === 'Activité' && (
        <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
          <h2 className="mb-3 text-lg font-black">Activité de modération</h2>
          {reports.length === 0 && <p className="text-xs text-zinc-500">Aucune notification de modération.</p>}
          {reports.map((r) => (
            <div key={r.id} className="border-b border-app-border py-3 last:border-0">
              <p className="text-sm font-bold">{r.reason}</p>
              <p className="text-[11px] text-zinc-500">{r.status} · {new Date(r.createdAt).toLocaleDateString('fr-FR')}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
};
