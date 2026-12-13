import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Search } from 'lucide-react';
import { useTribu } from '@/src/hooks/useTribu';
import { tribuService } from '@/src/services/tribuService';
import { navigate } from '@/src/lib/router';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { useAppStore } from '@/src/stores/useAppStore';
import { postService } from '@/src/services/postService';
import { searchService } from '@/src/services/searchService';
import type { SearchResults } from '@/src/types/search';
import { SocialLinksModal } from '@/src/components/profile/SocialLinksModal';
import { uploadService } from '@/src/services/uploadService';
import { mediaUrl } from '@/src/lib/media';

type Tab = 'Profil' | 'Membres' | 'Demandes' | 'Activité';

const CountBadge = ({ count }: { count: number }) => count === 0 ? null : (
  <span className="ml-2 rounded-full bg-[#e77259] px-2 py-0.5 text-[10px] font-black text-white">{count > 99 ? '99+' : count}</span>
);

/** Page de modération d'une communauté : réservée owner / modérateur. */
export const ManageCommunityPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { tribeInfo } = useTribu();
  const [tab, setTab] = useState<Tab>('Profil');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [socials, setSocials] = useState<Record<string, string>>({});
  const [avatar, setAvatar] = useState('');
  const [linksOpen, setLinksOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');
  const [hiddenJoin, setHiddenJoin] = useState<string[]>([]);
  const [hiddenMod, setHiddenMod] = useState<string[]>([]);
  const [permissionFor, setPermissionFor] = useState<{ id: string; userId: string; name: string } | null>(null);
  const [grantDelete, setGrantDelete] = useState(false);
  const [grantAll, setGrantAll] = useState(false);
  const [sanctionReason, setSanctionReason] = useState('');
  const [sanctionDays, setSanctionDays] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteQuery, setInviteQuery] = useState('');
  const { setSelectedProfileUserId, setSelectedPostId } = useAppStore();

  React.useEffect(() => {
    if (tribeInfo) {
      setName(tribeInfo.name);
      setDescription(tribeInfo.description ?? '');
      setSocials(tribeInfo.socialLinks ?? {});
      setAvatar(tribeInfo.avatar ?? '');
    }
  }, [tribeInfo]);

  const { data: inviteUsers } = useQuery<SearchResults>({
    queryKey: ['invite-users', inviteQuery],
    queryFn: () => searchService.search(inviteQuery, 'users'),
    enabled: inviteOpen && inviteQuery.trim().length >= 2,
  });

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
  const { data: members = [] } = useQuery({
    queryKey: ['tribe-members', tribeInfo?.id],
    queryFn: () => tribuService.getMembers(tribeInfo!.id),
    enabled: canManage && !!tribeInfo,
  });
  const { data: sanctions = [] } = useQuery({
    queryKey: ['tribe-sanctions', tribeInfo?.id],
    queryFn: () => tribuService.getSanctions(tribeInfo!.id),
    enabled: canManage && !!tribeInfo,
  });
  const joinList = joinRequests.map((r) => ({ id: (r as { userId?: string }).userId ?? (r as { id?: string }).id ?? '', userId: (r as { userId?: string }).userId ?? (r as { id?: string }).id ?? '', name: (r as { name?: string }).name ?? 'Membre', username: '' }));
  const modList = modRequests;
  const visibleJoin = joinList.filter((r) => !hiddenJoin.includes(r.id));
  const visibleMod = modList.filter((r) => !hiddenMod.includes(r.id));
  const requestsCount = visibleJoin.length + visibleMod.length;
  const visibleReports = reports;


  const refresh = () => queryClient.invalidateQueries();

  const resolveReport = (reportId: string, action: 'dismissed' | 'actioned') => {
    if (!tribeInfo) return;
    void tribuService.resolveTribeReport(tribeInfo.id, reportId, action)
      .then(() => refresh())
      .catch(() => setFeedback('Impossible de résoudre ce signalement pour le moment — réessaie.'));
  };

  React.useEffect(() => {
    if (tribeInfo && !canManage) navigate('Tribu');
  }, [tribeInfo, canManage]);

  if (!canManage) return null;

  const saveProfil = async () => {
    try {
      await tribuService.updateTribe(tribeInfo!.id, { name, description });
      setFeedback('Profil mis à jour.');
      refresh();
    } catch { setFeedback('Impossible de mettre à jour.'); }
  };

  const saveSocials = async (next: Record<string, string> = socials) => {
    try {
      await tribuService.updateTribe(tribeInfo!.id, { socialLinks: next });
      setFeedback('Liens sociaux enregistrés.');
      refresh();
    } catch { setFeedback('Impossible d’enregistrer les liens.'); }
  };

  const uploadAvatar = async (file?: File) => {
    if (!file) return;
    try {
      const result = await uploadService.uploadFile(file, 'avatar');
      if (result?.objectKey) {
        const url = mediaUrl(result.objectKey);
        setAvatar(url);
        await tribuService.updateTribe(tribeInfo!.id, { avatar: url });
        setFeedback('Image de la communauté mise à jour.');
        refresh();
      }
    } catch { setFeedback('Impossible de changer l’image.'); }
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
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-bold cursor-pointer ${tab === t ? 'bg-zinc-200 dark:bg-zinc-800 text-app-black dark:text-white' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}>
            {t}{t === 'Demandes' && <CountBadge count={requestsCount} />}{t === 'Activité' && <CountBadge count={visibleReports.length} />}
          </button>
        ))}
      </div>

      {tab === 'Profil' && (
        <div className="space-y-6">
          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5 space-y-4">
            <h2 className="text-lg font-black">À propos</h2>
            <div className="flex items-center gap-4">
              <ProfileAvatar src={avatar} alt={tribeInfo?.name ?? ''} size="lg" glow="brand" shape="cloud" />
              <label className="rounded-full border border-app-border px-4 py-2 text-xs font-bold cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800">
                Changer l’image
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void uploadAvatar(e.target.files?.[0])} />
              </label>
            </div>
            <label className="block text-xs font-bold text-zinc-500 uppercase">Nom</label>
            <input value={name} maxLength={300} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-app-border bg-zinc-50 dark:bg-zinc-950 px-4 py-3 outline-none" />
            <p className="text-right text-[10px] font-bold text-app-gray">{name.length}/300</p>
            <label className="block text-xs font-bold text-zinc-500 uppercase">Description</label>
            <textarea value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} className="w-full h-24 resize-none rounded-xl border border-app-border bg-zinc-50 dark:bg-zinc-950 px-4 py-3 outline-none" />
            <p className="text-right text-[10px] font-bold text-app-gray">{description.length}/1000</p>
            {isOwner && <button type="button" onClick={() => void saveProfil()} className="rounded-full bg-zinc-200 border border-zinc-400 px-5 py-2.5 text-xs font-black cursor-pointer">Enregistrer</button>}
          </section>

          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
            <h2 className="mb-3 text-lg font-black">Liens sociaux</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(socials).filter(([, v]) => v).map(([key, value]) => (
                <span key={key} className="rounded-full bg-white dark:bg-zinc-800 px-3 py-1.5 text-[11px] font-bold text-zinc-700 dark:text-zinc-300">{key}: {value}</span>
              ))}
              <button type="button" onClick={() => setLinksOpen(true)} className="flex items-center gap-2 rounded-full bg-zinc-200/80 dark:bg-zinc-700/80 px-4 py-2 text-xs font-bold cursor-pointer">+ Ajouter un lien</button>
            </div>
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
          <button type="button" onClick={() => setInviteOpen((v) => !v)} className="mb-3 rounded-full border border-app-border px-4 py-2 text-xs font-bold cursor-pointer">Inviter un membre</button>
          {inviteOpen && (
            <div className="mb-4 rounded-xl border border-app-border p-3">
              <input value={inviteQuery} onChange={(e) => setInviteQuery(e.target.value)} placeholder="Rechercher un profil…" className="w-full rounded-xl border border-app-border px-3 py-2 text-xs outline-none" />
              <div className="mt-2 space-y-1">
                {(inviteUsers?.users ?? []).map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-bold">{u.name} · @{u.username}</span>
                    <button type="button" onClick={() => { void tribuService.inviteToTribe(tribeInfo!.id, u.id).then(() => setFeedback(`Invitation envoyée à ${u.name}.`)).catch(() => setFeedback('Impossible d’envoyer l’invitation.')); }} className="rounded-full bg-[#e77259] px-3 py-1 font-black text-white cursor-pointer">Inviter</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mb-4 flex flex-wrap gap-2">
            <input value={sanctionReason} onChange={(e) => setSanctionReason(e.target.value)} placeholder="Raison (facultatif)" className="flex-1 rounded-xl border border-app-border px-3 py-2 text-xs outline-none" />
            <input type="number" min={1} max={3650} value={sanctionDays} onChange={(e) => setSanctionDays(e.target.value)} placeholder="Durée (jours, vide = permanent)" className="w-56 rounded-xl border border-app-border px-3 py-2 text-xs outline-none" />
          </div>
          {sanctions.length > 0 && (
            <div className="mb-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 p-3 text-xs text-zinc-500">
              Sanctions en cours : {sanctions.length}
            </div>
          )}
          {members.length === 0 && <p className="text-xs text-zinc-500">Aucun membre.</p>}
          {members.filter((m) => `${m.username} ${m.name}`.toLowerCase().includes(search.toLowerCase())).map((m) => (
            <div key={m.userId} className="flex items-center gap-3 border-b border-app-border py-3 last:border-0">
              <button type="button" onClick={() => navigate('Profil', m.userId)} className="shrink-0 cursor-pointer">
                <ProfileAvatar src={m.avatar ?? undefined} alt={m.name} size="sm" glow="brand" shape="cloud" />
              </button>
              <button type="button" onClick={() => navigate('Profil', m.userId)} className="min-w-0 flex-1 text-left cursor-pointer">
                <span className="block truncate text-sm font-bold text-app-black dark:text-zinc-100">u/{m.username}</span>
                <span className="block text-[11px] text-app-gray">{m.role}</span>
              </button>
              {m.role !== 'owner' && (
                <div className="flex gap-2">
                  {sanctions.some((s) => s.userId === m.userId) && (
                    <button type="button" onClick={() => { void tribuService.liftSanction(tribeInfo!.id, m.userId).then(refresh).catch(() => setFeedback('Impossible de lever la sanction.')); }} className="rounded-full border border-emerald-500 px-3 py-1.5 text-[11px] font-bold cursor-pointer">Lever</button>
                  )}
                  <button type="button" onClick={() => { if (!window.confirm(`Mettre ${m.username} en mute ?`)) return; const days = sanctionDays ? Number(sanctionDays) : undefined; void tribuService.sanction(tribeInfo!.id, m.userId, 'mute', sanctionReason || undefined, days).then(refresh).catch(() => setFeedback('Impossible de sanctionner.')); }} className="rounded-full border border-zinc-400 px-3 py-1.5 text-[11px] font-bold cursor-pointer">Mute</button>
                  <button type="button" onClick={() => { if (!window.confirm(`Bannir ${m.username} ?`)) return; const days = sanctionDays ? Number(sanctionDays) : undefined; void tribuService.sanction(tribeInfo!.id, m.userId, 'ban', sanctionReason || undefined, days).then(refresh).catch(() => setFeedback('Impossible de sanctionner.')); }} className="rounded-full border border-zinc-400 px-3 py-1.5 text-[11px] font-bold cursor-pointer">Ban</button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {tab === 'Demandes' && (
        <div className="space-y-6">
          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
            <h2 className="mb-3 text-lg font-black">Demandes d’adhésion</h2>
            {visibleJoin.length === 0 && <p className="text-xs text-zinc-500">Aucune demande.</p>}
            {visibleJoin.map((r) => (
              <div key={r.id} className="flex items-center gap-3 border-b border-app-border py-3 last:border-0">
                <button type="button" onClick={() => { setSelectedProfileUserId(r.userId); navigate('Profil', r.userId); }} className="shrink-0 cursor-pointer">
                  <ProfileAvatar alt={r.name} size="sm" glow="brand" shape="cloud" />
                </button>
                <button type="button" onClick={() => { setSelectedProfileUserId(r.userId); navigate('Profil', r.userId); }} className="min-w-0 flex-1 text-left cursor-pointer">
                  <span className="block truncate text-sm font-bold text-app-black dark:text-zinc-100">{r.username ? `u/${r.username}` : r.name}</span>
                  <span className="block text-[11px] text-app-gray">Demande de rejoindre v/{tribeInfo?.name}</span>
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { void tribuService.resolveJoinRequest(tribeInfo!.id, r.userId, true).then(() => { setHiddenJoin((prev) => [...prev, r.id]); refresh(); }).catch(() => setFeedback('Impossible d’accepter la demande.')); }} className="rounded-full bg-[#e77259] px-3 py-1.5 text-xs font-black text-white cursor-pointer">Accepter</button>
                  <button type="button" onClick={() => { void tribuService.resolveJoinRequest(tribeInfo!.id, r.userId, false).then(() => { setHiddenJoin((prev) => [...prev, r.id]); refresh(); }).catch(() => setFeedback('Impossible de refuser la demande.')); }} className="rounded-full border border-zinc-400 px-3 py-1.5 text-xs font-bold cursor-pointer">Refuser</button>
                </div>
              </div>
            ))}
          </section>
          <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
            <h2 className="mb-3 text-lg font-black">Demandes de modérateur</h2>
            {visibleMod.length === 0 && <p className="text-xs text-zinc-500">Aucune candidature.</p>}
            {visibleMod.map((r) => (
              <div key={r.id} className="flex items-center gap-3 border-b border-app-border py-3 last:border-0">
                <button type="button" onClick={() => { setSelectedProfileUserId(r.userId); navigate('Profil', r.userId); }} className="shrink-0 cursor-pointer">
                  <ProfileAvatar alt={r.name} size="sm" glow="brand" shape="cloud" />
                </button>
                <button type="button" onClick={() => { setSelectedProfileUserId(r.userId); navigate('Profil', r.userId); }} className="min-w-0 flex-1 text-left cursor-pointer">
                  <span className="block truncate text-sm font-bold text-app-black dark:text-zinc-100">u/{(r as { username?: string }).username ?? r.name}</span>
                  <span className="block text-[11px] text-app-gray">{r.comment ?? 'Candidature de modérateur'}</span>
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setPermissionFor({ id: r.id, userId: r.userId, name: r.name }); setGrantDelete(false); setGrantAll(false); }} className="rounded-full bg-[#e77259] px-3 py-1.5 text-xs font-black text-white cursor-pointer">Accepter</button>
                  <button type="button" onClick={() => { void tribuService.resolveModeratorRequest(tribeInfo!.id, r.id, 'decline').then(() => { setHiddenMod((prev) => [...prev, r.id]); refresh(); }).catch(() => setFeedback('Impossible de refuser la candidature.')); }} className="rounded-full border border-zinc-400 px-3 py-1.5 text-xs font-bold cursor-pointer">Refuser</button>
                </div>
              </div>
            ))}
          </section>

          {permissionFor && (
            <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
              <h3 className="text-sm font-black">Droits du modérateur · {permissionFor.name}</h3>
              <div className="mt-3 space-y-2">
                <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
                  <input type="checkbox" checked={grantAll} onChange={(e) => setGrantAll(e.target.checked)} className="cursor-pointer" />
                  Tout donner
                </label>
                <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
                  <input type="checkbox" checked={grantAll || grantDelete} onChange={(e) => setGrantDelete(e.target.checked)} disabled={grantAll} className="cursor-pointer" />
                  Supprimer les posts de la communauté
                </label>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => setPermissionFor(null)} className="rounded-full border border-zinc-400 px-4 py-2 text-xs font-bold cursor-pointer">Annuler</button>
                <button type="button" onClick={() => {
                  const p = permissionFor;
                  setPermissionFor(null);
                  const permissions = grantAll || grantDelete ? ['deletePosts'] : [];
                  void tribuService.resolveModeratorRequest(tribeInfo!.id, p.id, 'accept', permissions)
                    .then(() => { setHiddenMod((prev) => [...prev, p.id]); refresh(); })
                    .catch(() => setFeedback('Impossible d’accepter la candidature.'));
                }} className="rounded-full bg-[#e77259] px-4 py-2 text-xs font-black text-white cursor-pointer">Confirmer</button>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'Activité' && (
        <section className="rounded-[20px] border border-app-border bg-white dark:bg-zinc-900 p-5">
          <h2 className="mb-3 text-lg font-black">Activité de modération</h2>
          {visibleReports.length === 0 && <p className="text-xs text-zinc-500">Aucune notification de modération.</p>}
          {visibleReports.map((r) => (
            <div key={r.id} className="border-b border-app-border py-3 last:border-0">
              <p className="text-sm font-bold">{r.reason ?? 'Signalement'}</p>
              <p className="text-[11px] text-zinc-500">{(r as { reporterName?: string }).reporterName ?? 'Membre'} · {new Date(r.createdAt).toLocaleDateString('fr-FR')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => { setSelectedPostId((r as { targetId?: string }).targetId ?? r.id); navigate('PostDetail'); }} className="rounded-full border border-zinc-400 px-3 py-1.5 text-[11px] font-bold cursor-pointer">Voir le post</button>
                <button type="button" onClick={() => { void postService.deletePost((r as { targetId?: string }).targetId ?? r.id).then(() => resolveReport(r.id, 'actioned')).catch(() => setFeedback('Impossible de traiter ce signalement — réessaie.')); }} className="rounded-full bg-[#e77259] px-3 py-1.5 text-[11px] font-black text-white cursor-pointer">Supprimer le post</button>
                <button type="button" onClick={() => resolveReport(r.id, 'actioned')} className="rounded-full border border-zinc-400 px-3 py-1.5 text-[11px] font-bold cursor-pointer">Résoudre</button>
                <button type="button" onClick={() => resolveReport(r.id, 'dismissed')} className="rounded-full border border-zinc-400 px-3 py-1.5 text-[11px] font-bold cursor-pointer">Classer sans suite</button>
              </div>
            </div>
          ))}
        </section>
      )}

          </main>
  );
};
