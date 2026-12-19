import React, { useEffect, useState } from 'react';
import { PanelRightOpen, Plus } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { useLoveChat } from '@/src/hooks/useLoveChat';
import { loveService, type LoveProfileResponse } from '@/src/services/loveService';
import { LoveActiveMatches } from '@/src/components/love/LoveActiveMatches';
import { LoveOnboarding } from '@/src/components/love/LoveOnboarding';
import { LoveRequestsPage, LOVE_SAMPLE_REQUEST_COUNT } from '@/src/pages/LoveRequestsPage';
import { LoveMessageBubble, LoveTypingBubble } from '@/src/components/love/LoveMessageBubble';
import { LoveResults } from '@/src/components/love/LoveResults';
import { LoveComposer } from '@/src/components/love/LoveComposer';
import { LoveHistoryRail } from '@/src/components/love/LoveHistoryRail';
import { LoveExamples } from '@/src/components/love/LoveExamples';
import { isQuotaExhausted } from '@/src/lib/loveQuota';
import type { LoveMatch } from '@/src/types/love';

const LOVE_PROFILE_KEY = ['love', 'profile'] as const;

export const LoveColumn: React.FC = () => {
  const { setActiveTab } = useUIStore();
  const { setSelectedProfileUserId } = useAppStore();
  const chat = useLoveChat();
  const queryClient = useQueryClient();
  const [activeMatches, setActiveMatches] = useState<LoveMatch[]>([]);
  const [editingProfile, setEditingProfile] = useState(false);
  // Rail d'historique à droite, rétractable (design Love historique).
  const [historyOpen, setHistoryOpen] = useState(true);
  const [loveView, setLoveView] = useState<'chat' | 'requests'>('chat');
  // Questionnaire Love en cache React Query : invalidé après chaque enregistrement.
  const profileQuery = useQuery({ queryKey: LOVE_PROFILE_KEY, queryFn: () => loveService.getProfile(), staleTime: 5 * 60_000, retry: false });
  const loveRequestsQuery = useQuery({ queryKey: ['love', 'requests'], queryFn: loveService.getRequests, staleTime: 30_000, retry: false });
  const loveRequestsCount = (loveRequestsQuery.data?.length ?? 0) + LOVE_SAMPLE_REQUEST_COUNT;
  // null = inconnu (chargement), false = questionnaire à faire, true = profil Love complété (erreur : on n'enferme pas la personne)
  const profileDone: boolean | null = profileQuery.isError ? true : profileQuery.data ? profileQuery.data.completed : null;
  const onProfileSaved = async (saved?: LoveProfileResponse) => {
    if (saved) queryClient.setQueryData(LOVE_PROFILE_KEY, saved);
    await queryClient.invalidateQueries({ queryKey: LOVE_PROFILE_KEY });
    if (editingProfile) {
      setEditingProfile(false);
      chat.appendMessage(`C’est enregistré : j’utiliserai tes nouvelles préférences pour tes prochaines recherches.${saved?.notice ? ` ${saved.notice}` : ''}`);
    }
  };
  useEffect(() => { loveService.fetchActiveMatches().then(setActiveMatches).catch(() => undefined); }, []);

  /** Ouvre le profil complet de la personne proposée (pas de conversation sans acceptation). */
  const openProfile = (id: string) => { setSelectedProfileUserId(id); setActiveTab('Totem'); };
  const quotaExhausted = isQuotaExhausted(chat.quota);
  const showExamples = !chat.messages.some((m) => m.role === 'user') && !chat.justStarted;

  // Première utilisation de Love : questionnaire en discussion avant toute recherche.
  // La discussion s'affiche tout de suite ; l'onboarding n'arrive que si
  // le profil Love est chargé et incomplet.
  const inOnboarding = profileDone === false || editingProfile;

  return (
    <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 gap-0 overflow-hidden px-4 pb-8 pt-4 lg:px-6">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="mb-4 flex items-center border-b border-zinc-200 dark:border-zinc-800">
          <button type="button" onClick={() => setLoveView('chat')} className={`px-4 py-3 text-sm font-black transition-colors cursor-pointer ${loveView === 'chat' ? 'text-app-black dark:text-white' : 'text-zinc-400'}`}>Love</button>
          <span className="h-5 w-px bg-zinc-300 dark:bg-zinc-700" aria-hidden="true" />
          <button type="button" onClick={() => setLoveView('requests')} className={`flex items-center gap-2 px-4 py-3 text-sm font-black transition-colors cursor-pointer ${loveView === 'requests' ? 'text-app-black dark:text-white' : 'text-zinc-400'}`}>
            Demande reçue
            {loveRequestsCount > 0 && <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black leading-[18px] text-white">{loveRequestsCount > 99 ? '99+' : loveRequestsCount}</span>}
          </button>
        </div>
        {loveView === 'requests' ? (
          <LoveRequestsPage embedded />
        ) : (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <section className="flex min-h-0 flex-1 overflow-hidden rounded-none border border-app-border bg-app-card shadow-sm">
              <div className="flex min-w-0 flex-1 flex-col">
                <header className="shrink-0 border-b border-app-border px-5 py-4 sm:px-7">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-zinc-800 dark:text-zinc-200">Love AI</p>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => { chat.newChat(); setLoveView('chat'); requestAnimationFrame(() => document.getElementById('love-composer-input')?.focus()); }} aria-label="Nouvelle discussion" title="Nouvelle discussion" className="flex h-8 w-8 items-center justify-center rounded-lg border border-app-border text-zinc-700 hover:bg-app-muted"><Plus className="h-4 w-4" /></button>
                      {!historyOpen && <button type="button" onClick={() => setHistoryOpen(true)} aria-label="Afficher l’historique" title="Afficher l’historique" className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-700 hover:bg-app-muted"><PanelRightOpen className="h-4 w-4" /></button>}
                    </div>
                  </div>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7">
                  {inOnboarding ? (
                    <LoveOnboarding embedded onDone={onProfileSaved} initialAnswers={editingProfile ? profileQuery.data?.answers ?? null : null} suggestions={profileQuery.data?.suggestions ?? null} onCancel={() => setEditingProfile(false)} />
                  ) : (
                    <div className="mx-auto max-w-3xl space-y-4">
                      {chat.hasOlder && <div className="flex justify-center"><button type="button" onClick={() => { void chat.loadOlder(); }} disabled={chat.loadingOlder} className="rounded-full border border-app-border px-3 py-1.5 text-xs font-semibold text-app-gray hover:text-app-text disabled:opacity-40">{chat.loadingOlder ? 'Chargement…' : 'Messages précédents'}</button></div>}
                      {chat.messages.map((message) => (
                        <React.Fragment key={message.id}>
                          <LoveMessageBubble message={message} showProposal={Boolean(message.proposal && !message.proposal.used && message.id === chat.lastProposalId)} busy={chat.busy} quotaExhausted={quotaExhausted} onRetry={(id) => { void chat.retrySend(id); }} onRunSearch={() => { if (message.proposal) void chat.runSearch(message.id, message.proposal); }} />
                          {message.id === chat.lastResultsId && message.results !== undefined && (
                            <LoveResults results={message.results} snapshotId={message.snapshotId} liked={chat.liked} passed={chat.passed} busy={chat.busy} quotaExhausted={quotaExhausted} showMore={chat.showMore} onLike={chat.like} onPass={chat.pass} onProfile={openProfile} onMore={() => { void chat.send('Propose-moi 4 autres personnes avec les mêmes critères'); }} />
                          )}
                        </React.Fragment>
                      ))}
                      {chat.typing && <LoveTypingBubble />}
                      {showExamples && <LoveExamples busy={chat.busy} quotaExhausted={quotaExhausted} onSendText={(text) => { void chat.send(text); }} />}
                      {chat.criteriaChips.length > 0 && <div className="flex flex-wrap gap-2 pl-2">{chat.criteriaChips.map((c) => <span key={c} className="rounded-full border border-app-border bg-app-bg px-3 py-1.5 text-xs font-medium text-app-gray">{c}</span>)}</div>}
                      <div ref={chat.endRef} />
                    </div>
                  )}
                </div>
                {!inOnboarding && <LoveComposer query={chat.query} dictation={chat.dictation} voice={chat.voice} busy={chat.busy} quotaExhausted={quotaExhausted} onQueryChange={chat.handleQueryChange} onSend={() => { void chat.send(); }} />}
              </div>
              {historyOpen && <LoveHistoryRail conversations={chat.conversations} onClose={() => setHistoryOpen(false)} onSelect={(id) => { void chat.selectConversation(id); }} onRemove={(id) => { void chat.removeConversation(id); }} />}
            </section>
            {activeMatches.length > 0 && <section className="mt-6"><div className="mb-3"><p className="text-xs font-bold uppercase tracking-wider text-[#e77259]">Tes connexions</p><h2 className="mt-1 text-xl font-semibold text-app-text">Matchs Love actifs</h2></div><LoveActiveMatches matches={activeMatches} setSelectedMatch={() => undefined} onOpenChat={(match) => { void chat.openChatWith(match.id, true); }} /></section>}
            {Object.keys(chat.liked).length > 0 && <p className="mt-4 text-center text-xs text-app-gray">Ta demande de match a été envoyée. Si l’autre personne répond oui aussi, c’est un match et elle apparaîtra dans tes matchs actifs.</p>}
          </div>
        )}
      </div>
    </main>
  );
};
