import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { ArrowUp, Check, Heart, Loader2, MapPin, MessageCircle, Mic, MicOff, Square, PanelRightClose, PanelRightOpen, Plus, RotateCcw, Search, ChevronRight, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAgentConversation, type AgentAudioMeta } from '@/src/hooks/useAgentConversation';
import { useVoiceInput } from '@/src/hooks/useVoiceInput';
import { useCardImpression } from '@/src/hooks/useCardImpression';
import { trackLoveImpression } from '@/src/lib/loveImpressions';
import { useAppStore } from '@/src/stores/useAppStore';
import { chatService } from '@/src/services/chat.service';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconHeart, IconUserHeart } from '@tabler/icons-react';
import { loveService, type LoveCandidateAction, type LoveConversationResponse, type LoveProfileResponse } from '@/src/services/loveService';
import { ApiError } from '@/src/services/api';
import { LoveActiveMatches } from '@/src/components/love/LoveActiveMatches';
import { LoveOnboarding } from '@/src/components/love/LoveOnboarding';
import { LoveRequestsPage, LOVE_SAMPLE_REQUEST_COUNT } from '@/src/pages/LoveRequestsPage';
import type { LoveMatch, LoveSearchQuota, LoveSearchResult } from '@/src/types/love';
import { isQuotaExhausted } from '@/src/lib/loveQuota';

const WELCOME = 'Salut. Je vais t’aider à trouver des personnes qui correspondent vraiment à ce que tu recherches. Dis-moi simplement le type de personne que tu aimerais rencontrer.';

type Role = 'user' | 'assistant';
type ChatMessage = { id: string; role: Role; content: string; criteria?: string[]; results?: LoveSearchResult[]; snapshotId?: string; proposal?: { snapshotId: string; used?: boolean }; clientMessageId?: string; status?: 'sending' | 'failed' };

const QUICK_PROMPTS = [
  'Une personne proche de ma région qui aime voyager',
  'un homme',
  'vas y',
  'non tkt donne moi juste la personne tkt',
  'oui 30 ans',
];

const MatchCard: React.FC<{ match: LoveSearchResult; snapshotId?: string; liked: boolean; onLike: () => void; onPass: () => void; onProfile: () => void }> = ({ match, snapshotId, liked, onLike, onPass, onProfile: openProfile }) => {
  // #350-b : rendu au montage, vue à 50 % pendant 1 s, ouverture de fiche ; le rang est revérifié côté serveur.
  const impressionRef = useCardImpression<HTMLElement>(snapshotId, match.id, match.rank);
  const onProfile = () => { if (snapshotId) trackLoveImpression(snapshotId, match.id, 'profile_open', match.rank); openProfile(); };
  // Geste de glisser la carte : droite = j'aime, gauche = passer (les boutons restent disponibles).
  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-240, 240], [-7, 7]);
  const likeOpacity = useTransform(dragX, [30, 120], [0, 1]);
  const passOpacity = useTransform(dragX, [-30, -120], [0, 1]);
  const handleDragEnd = (_event: unknown, info: PanInfo) => {
    if ((info.offset.x > 110 || info.velocity.x > 550) && !liked) onLike();
    else if (info.offset.x < -110 || info.velocity.x < -550) onPass();
    void animate(dragX, 0, { type: 'spring', stiffness: 260, damping: 24 });
  };
  return (
    <motion.article ref={impressionRef} data-testid="love-match-card" layout initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} drag="x" dragMomentum={false} style={{ x: dragX, rotate: dragRotate }} onDragEnd={handleDragEnd} whileDrag={{ scale: 1.015, zIndex: 30 }} className="relative overflow-hidden rounded-[28px] border border-app-border bg-app-card shadow-sm">
      <motion.span aria-hidden="true" style={{ opacity: likeOpacity }} className="pointer-events-none absolute right-4 top-24 z-20 -rotate-12 rounded-[8px] border-2 border-emerald-500 bg-white/90 px-3 py-1 text-sm font-black uppercase tracking-wide text-emerald-600">J’aime</motion.span>
      <motion.span aria-hidden="true" style={{ opacity: passOpacity }} className="pointer-events-none absolute left-4 top-24 z-20 rotate-12 rounded-[8px] border-2 border-red-500 bg-white/90 px-3 py-1 text-sm font-black uppercase tracking-wide text-red-600">Passer</motion.span>
      <div role="button" tabIndex={0} aria-label={`Voir le profil de ${match.name}`} onClick={onProfile} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onProfile(); }} className="relative aspect-[4/4.8] cursor-pointer overflow-hidden bg-app-muted">
        {match.avatar ? <img src={match.avatar} alt={match.name} className="h-full w-full object-cover transition duration-500 hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center text-5xl font-semibold text-app-gray">{match.name?.charAt(0)}</div>}
        <div className="absolute inset-x-3 top-3 flex justify-between gap-2"><span className="rounded-full bg-black/70 px-3 py-1.5 text-sm font-bold text-white backdrop-blur">{match.matchScore}%</span>{match.online && <span className="rounded-full bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-gray-800"><span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />En ligne</span>}</div>
        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-white drop-shadow-lg"><div className="min-w-0"><h3 className="truncate text-xl font-semibold">{match.name}, {match.age}</h3><p className="flex items-center gap-1 text-sm opacity-90"><MapPin className="h-3.5 w-3.5" />{match.country || 'International'}</p></div><span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold backdrop-blur">Top {match.rank}</span></div>
      </div>
      <div className="space-y-4 p-4"><p className="line-clamp-2 text-sm leading-6 text-app-gray">{match.about || 'Profil culturellement ouvert et disponible pour faire connaissance.'}</p><div className="space-y-2">{match.reasons.slice(0, 3).map((reason) => <div key={reason} className="flex items-start gap-2 text-xs text-app-text"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{reason}</div>)}</div><div className="grid grid-cols-3 gap-1.5">{[['Valeurs', match.breakdown.values], ['Culture', match.breakdown.culture], ['Intérêts', match.breakdown.interests]].map(([label, value]) => <div key={label as string} className="rounded-xl bg-app-muted p-2 text-center"><p className="text-sm font-semibold">{value}%</p><p className="text-[10px] text-app-gray">{label}</p></div>)}</div><div className="flex items-center gap-2"><button onClick={onPass} aria-label="Passer" className="flex h-10 w-10 items-center justify-center rounded-full border border-app-border text-app-gray hover:bg-app-muted"><X className="h-4 w-4" /></button><button onClick={onLike} disabled={liked} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#e77259] text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"><Heart className="h-4 w-4 fill-current" />{liked ? 'Requête envoyée' : 'Envoyer une requête'}</button><button onClick={onProfile} aria-label="Voir le profil" className="flex h-10 w-10 items-center justify-center rounded-full border border-app-border text-app-text hover:bg-app-muted"><MessageCircle className="h-4 w-4" /></button></div></div>
    </motion.article>
  );
};

const chipLabels = (criteria: Record<string, unknown>) => {
  const chips: string[] = [];
  if (typeof criteria.ageMin === 'number' || typeof criteria.ageMax === 'number') chips.push(`${criteria.ageMin ?? 18} - ${criteria.ageMax ?? 100} ans`);
  if (Array.isArray(criteria.genders)) chips.push(criteria.genders.includes('female') ? 'Femme' : criteria.genders.includes('male') ? 'Homme' : 'Non-binaire');
  if (criteria.relationshipGoal === 'serious') chips.push('Relation sérieuse');
  if (criteria.relationshipGoal === 'casual') chips.push('Sans engagement');
  if (criteria.distanceKm) chips.push(`À moins de ${criteria.distanceKm} km`);
  if (Array.isArray(criteria.keywords)) chips.push(...criteria.keywords.slice(0, 5).map(String));
  return chips;
};

const LOVE_PROFILE_KEY = ['love', 'profile'] as const;

export const LoveColumn: React.FC = () => {
  const { setActiveTab, openLoveChat } = useUIStore();
  const { setSelectedProfileUserId } = useAppStore();
  // #349-a : conversation servie par le client commun de l'agent (historique serveur, envoi idempotent, reprise).
  const conv = useAgentConversation<LoveConversationResponse>('love', {
    welcome: WELCOME,
    sendTurn: (input) => loveService.conversation(input),
    // #345 : un tour ne lance jamais le moteur ; une proposition attend le clic de l'utilisateur.
    toAssistant: (data) => ({
      content: data.reply,
      criteria: data.criteria ? chipLabels(data.criteria) : [],
      proposal: data.phase === 'proposal' && data.confirmation ? { snapshotId: data.confirmation.snapshotId } : undefined,
    }),
    errorMessage: (e) => (e instanceof Error ? e.message : 'Je n’arrive pas à lancer cette recherche pour le moment.'),
  });
  const messages = conv.messages as ChatMessage[];
  const setMessages = (fn: (m: ChatMessage[]) => ChatMessage[]) => conv.setMessages((m) => fn(m as ChatMessage[]));
  const conversations = conv.conversations;
  const activeConversationId = conv.activeId;
  const [query, setQuery] = useState('');
  // #349-c : dictée relue dans le champ ; ses métadonnées partent avec le message, jamais l'audio.
  const [dictation, setDictation] = useState<AgentAudioMeta | null>(null);
  const voice = useVoiceInput((text, audio) => { setQuery((q) => (q.trim() ? `${q.trim()} ${text}` : text)); setDictation(audio); });
  const [results, setResults] = useState<LoveSearchResult[]>([]);
  const [activeMatches, setActiveMatches] = useState<LoveMatch[]>([]);
  const [quota, setQuota] = useState<LoveSearchQuota>({ limit: 20, used: 0, remaining: 20 });
  const [loading, setLoading] = useState(false);
  const busy = loading || conv.sending;
  const [typing, setTyping] = useState(false);
  const [criteriaChips, setCriteriaChips] = useState<string[]>([]);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [passed, setPassed] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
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
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content: `C’est enregistré : j’utiliserai tes nouvelles préférences pour tes prochaines recherches.${saved?.notice ? ` ${saved.notice}` : ''}` }]);
    }
  };
  useEffect(() => { Promise.all([loveService.getSearchQuota(), loveService.fetchActiveMatches()]).then(([q, matches]) => { setQuota(q); setActiveMatches(matches); }).catch(() => undefined); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, typing]);

  const send = async (text = query) => {
    if (!text.trim() || busy || isQuotaExhausted(quota)) return;
    const extra = dictation && text === query ? { channel: 'audio_transcript' as const, audio: dictation } : {};
    setQuery(''); setDictation(null); setTyping(true);
    // #346 : on n'envoie que le nouveau message ; le serveur relit la conversation.
    const out = await conv.send(text, extra);
    setTyping(false);
    if (!out) return;
    if (out.ok) {
      const data = out.result;
      setCriteriaChips(data.criteria ? chipLabels(data.criteria) : []);
      setQuota((q) => (data.remainingSearches < 0 ? { ...q, remaining: -1, unlimited: true } : { ...q, used: q.limit - data.remainingSearches, remaining: data.remainingSearches }));
    } else if (!('resynced' in out)) {
      // Échec : aucune ancienne carte ne reste affichée comme si elle répondait à cette demande.
      setResults([]);
    }
  };
  /** Message resté sans réponse (coupure) : renvoyé avec le même identifiant, un seul message en base. */
  const retrySend = async (clientMessageId: string) => {
    setTyping(true);
    const out = await conv.retry(clientMessageId);
    setTyping(false);
    if (out?.ok) setQuota((q) => (out.result.remainingSearches < 0 ? { ...q, remaining: -1, unlimited: true } : { ...q, used: q.limit - out.result.remainingSearches, remaining: out.result.remainingSearches }));
  };

  /** Action explicite de l'utilisateur : seule voie qui lance le moteur Love (#345). */
  const runSearch = async (messageId: string, proposal: NonNullable<ChatMessage['proposal']>) => {
    if (busy || proposal.used || isQuotaExhausted(quota)) return;
    setLoading(true); setTyping(true);
    setMessages((m) => m.map((x) => (x.id === messageId && x.proposal ? { ...x, proposal: { ...x.proposal, used: true } } : x)));
    try {
      const out = await loveService.confirmSearch(proposal.snapshotId);
      // Chaque réponse du moteur remplace la sélection, y compris par une liste vide.
      setResults(out.results);
      setPassed({});
      setQuota((q) => (out.remainingSearches < 0 ? { ...q, remaining: -1, unlimited: true } : { ...q, used: q.limit - out.remainingSearches, remaining: out.remainingSearches }));
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content: out.followUp ? `${out.reply}\n${out.followUp}` : out.reply, results: out.results, snapshotId: out.snapshotId }]);
    } catch (e) {
      setResults([]);
      // Panne moteur : le serveur a libéré la proposition, l'utilisateur peut réessayer.
      const retryable = e instanceof ApiError && e.code === 'LOVE_ENGINE_UNAVAILABLE';
      if (retryable) setMessages((m) => m.map((x) => (x.id === messageId && x.proposal ? { ...x, proposal: { ...x.proposal, used: false } } : x)));
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content: e instanceof Error ? e.message : 'Je n’arrive pas à lancer cette recherche pour le moment.', results: [] }]);
    } finally { setTyping(false); setLoading(false); }
  };

  /** Une clé par intention (sélection, personne, action), réutilisée à chaque nouvel essai (#347). */
  const actionKeys = useRef(new Map<string, string>());
  const keyFor = (snapshotId: string, id: string, action: LoveCandidateAction) => {
    const k = `${snapshotId}:${id}:${action}`;
    let key = actionKeys.current.get(k);
    if (!key) { key = crypto.randomUUID(); actionKeys.current.set(k, key); }
    return key;
  };
  const like = async (snapshotId: string | undefined, id: string) => {
    if (!snapshotId) return;
    try {
      const out = await loveService.actOnCandidate(snapshotId, { candidateId: id, action: 'accept', idempotencyKey: keyFor(snapshotId, id, 'accept') });
      // Décision déjà prise auparavant (like ou passer) : rien n'a changé, on ne l'affiche pas comme un nouveau like.
      if (out.state === 'already_decided' && !out.matched) {
        setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content: 'Tu avais déjà répondu pour ce profil : rien n’a changé.' }]);
        return;
      }
      setLiked((v) => ({ ...v, [id]: true }));
      if (out.matched) setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content: 'C’est réciproque : votre conversation est ouverte.' }]);
    } catch (e) {
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content: e instanceof Error ? e.message : 'Impossible d’envoyer ton intérêt.' }]);
    }
  };
  const pass = (snapshotId: string | undefined, id: string) => {
    // La carte disparaît tout de suite ; l'appel est idempotent et peut être rejoué sans effet double.
    // S'il est refusé (sélection expirée…), la carte revient : rien n'a été enregistré.
    if (snapshotId) {
      void loveService.actOnCandidate(snapshotId, { candidateId: id, action: 'pass', idempotencyKey: keyFor(snapshotId, id, 'pass') }).catch((e: unknown) => {
        setPassed((v) => { const next = { ...v }; delete next[id]; return next; });
        setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content: e instanceof Error ? e.message : 'Impossible de passer ce profil pour le moment.' }]);
      });
    }
    setPassed((v) => ({ ...v, [id]: true }));
  };
  const openChatWith = async (id: string, alreadyMatched = false) => {
    if (alreadyMatched) { openLoveChat(); return; }
    try {
      const conversation = await chatService.ensureConversationWith(id);
      openLoveChat(conversation.id);
    } catch (e) {
      const content = e instanceof ApiError && e.code === 'CONTACT_CONSENT_REQUIRED'
        ? 'Cette personne n’accepte pas encore les messages directs. Envoie-lui d’abord ton intérêt avec « J’aime » : si elle te répond, la conversation s’ouvrira.'
        : e instanceof Error ? e.message : 'Impossible d’ouvrir la conversation pour le moment.';
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content }]);
    }
  };
  const history = conversations;
  const resetView = () => {
    setResults([]);
    setCriteriaChips([]);
    setPassed({});
    setLiked({});
  };
  const newChat = () => {
    conv.startNew();
    resetView();
  };
  /** Rouvre une conversation : les messages sont relus côté serveur (texte uniquement). */
  const selectConversation = async (id: string) => {
    if (id === activeConversationId) return;
    resetView();
    try { await conv.open(id); } catch (e) {
      conv.append({ role: 'assistant', content: e instanceof Error ? e.message : 'Impossible de rouvrir cette conversation.' });
    }
  };
  /** Supprime la conversation côté serveur (messages et signaux), puis du cache local. */
  const removeConversation = async (id: string) => {
    try {
      if (id === activeConversationId) resetView();
      await conv.remove(id);
    } catch (e) {
      conv.append({ role: 'assistant', content: e instanceof Error ? e.message : 'Impossible d’effacer cette conversation.' });
    }
  };
  const visibleResults = useMemo(() => results.filter((r) => !passed[r.id]), [results, passed]);
  /** Dernière réponse issue du moteur, vide comprise : seules ses cartes restent affichées (#345). */
  const lastResultsId = useMemo(() => [...messages].reverse().find((m) => m.role === 'assistant' && m.results !== undefined)?.id, [messages]);

  /** Ouvre le profil complet de la personne proposée (pas de conversation sans acceptation). */
  const openProfile = (id: string) => { setSelectedProfileUserId(id); setActiveTab('Totem'); };

  /** Sélection de profils rendue comme faisant partie de la conversation avec l'IA. */
  const lastProposalId = useMemo(() => [...messages].reverse().find((m) => m.role === 'assistant' && (m.proposal || m.results !== undefined))?.id, [messages]);

  /** Bouton de confirmation : affiché sous la dernière proposition non utilisée (#345). */
  const renderProposal = (message: ChatMessage) => {
    const proposal = message.proposal;
    if (!proposal || proposal.used || message.id !== lastProposalId) return null;
    return (
      <div className="pl-2 pt-1">
        <button type="button" data-testid="love-run-search" onClick={() => runSearch(message.id, proposal)} disabled={busy || isQuotaExhausted(quota)} className="flex items-center gap-1.5 rounded-full bg-[#e77259] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40">
          <Search className="h-3.5 w-3.5" />Lancer la recherche
        </button>
      </div>
    );
  };

  const renderCards = (message: ChatMessage) => {
    // Une sélection remplacée par une recherche plus récente (vide ou échouée) n'est plus affichée.
    if (message.results === undefined || message.id !== lastResultsId) return null;
    if (message.results.length === 0) {
      return <p className="pl-2 pt-1 text-xs text-app-gray" data-testid="love-empty-results">Aucun profil à afficher pour cette recherche.</p>;
    }
    const cards = message.results.filter((r) => !passed[r.id]);
    if (!cards.length) return null;
    const cardProps = (match: LoveSearchResult) => ({ match, snapshotId: message.snapshotId, liked: Boolean(liked[match.id]), onLike: () => like(message.snapshotId, match.id), onPass: () => pass(message.snapshotId, match.id), onProfile: () => openProfile(match.id) });
    const showTrio = cards.length >= 3;
    const trio = showTrio ? cards.slice(0, 3) : [];
    const rest = showTrio ? cards.slice(3) : cards;
    return (
      <div className="pl-2 pt-1">
        {showTrio && (
          <div data-testid="love-weekly-trio" className="mb-4 rounded-[10px] border border-app-border bg-app-card p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#e77259]">Trio hebdomadaire</p>
            <p className="mt-1.5 text-sm leading-6 text-app-text">Voici les trois personnes que je te propose cette semaine. Glisse une carte vers la droite pour l’aimer, vers la gauche pour passer - ou utilise les boutons de la carte.</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300"><Heart className="h-3 w-3 fill-current" />Glisser à droite : j’aime</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-app-border bg-app-muted px-2.5 py-1 text-app-gray"><X className="h-3 w-3" />Glisser à gauche : passer</span>
            </div>
          </div>
        )}
        {showTrio && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {trio.map((match) => <MatchCard key={match.id} {...cardProps(match)} />)}
          </div>
        )}
        {rest.length > 0 && (
          <div className={`grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4 ${showTrio ? 'mt-5' : ''}`}>
            {rest.map((match) => <MatchCard key={match.id} {...cardProps(match)} />)}
          </div>
        )}
        {visibleResults.length > 0 && (
          <button onClick={() => send('Propose-moi 4 autres personnes avec les mêmes critères')} disabled={busy || isQuotaExhausted(quota)} className="mt-4 flex items-center gap-1.5 rounded-full border border-app-border px-3 py-2 text-xs font-semibold text-app-gray hover:text-app-text disabled:opacity-40"><RotateCcw className="h-3.5 w-3.5" />Autres profils</button>
        )}
      </div>
    );
  };

  // Première utilisation de Love : questionnaire en discussion avant toute recherche.
  // La discussion s'affiche tout de suite ; l'onboarding n'arrive que si
  // le profil Love est chargé et incomplet.
  const inOnboarding = profileDone === false || editingProfile;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 gap-0 overflow-hidden px-4 pb-8 pt-4 lg:px-6">
        <div className="flex min-w-0 flex-1 flex-col">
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
          <div className="flex min-w-0 flex-1 flex-col">
      <section className="flex min-h-0 flex-1 overflow-hidden rounded-none border border-app-border bg-app-card shadow-sm">
        <div className="flex min-w-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-app-border px-5 py-4 sm:px-7"><div className="flex items-center justify-between gap-4"><p className="text-xs font-bold uppercase tracking-[.16em] text-zinc-800 dark:text-zinc-200">Love AI</p>{!historyOpen && <button type="button" onClick={() => setHistoryOpen(true)} aria-label="Afficher l’historique" title="Afficher l’historique" className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-700 hover:bg-app-muted"><PanelRightOpen className="h-4 w-4" /></button>}</div></header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7">
          {inOnboarding ? (
            <LoveOnboarding embedded onDone={onProfileSaved} initialAnswers={editingProfile ? profileQuery.data?.answers ?? null : null} suggestions={profileQuery.data?.suggestions ?? null} onCancel={() => setEditingProfile(false)} />
          ) : <div className="mx-auto max-w-3xl space-y-4">
          {conv.hasOlder && <div className="flex justify-center"><button type="button" onClick={() => { void conv.loadOlder(); }} disabled={conv.loadingOlder} className="rounded-full border border-app-border px-3 py-1.5 text-xs font-semibold text-app-gray hover:text-app-text disabled:opacity-40">{conv.loadingOlder ? 'Chargement…' : 'Messages précédents'}</button></div>}{messages.map((message) => <React.Fragment key={message.id}><motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-[24px] px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'rounded-br-md bg-[#e77259] text-white' : 'rounded-bl-md bg-app-muted text-app-text'}`}><p>{message.content}</p>{message.status === 'failed' && message.clientMessageId && <button type="button" data-testid="love-retry-send" onClick={() => retrySend(message.clientMessageId!)} disabled={busy} className="mt-2 flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold hover:bg-white/30 disabled:opacity-50"><RotateCcw className="h-3 w-3" />Non envoyé · Réessayer</button>}{message.criteria && message.criteria.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{message.criteria.map((c) => <span key={c} className="rounded-full border border-current/10 bg-white/60 px-2.5 py-1 text-[11px] font-semibold text-app-text dark:bg-black/10">{c}</span>)}</div>}</div></motion.div>{renderProposal(message)}{renderCards(message)}</React.Fragment>)}
          {typing && <div className="flex justify-start"><div className="rounded-[24px] rounded-bl-md bg-app-muted px-4 py-3"><span className="inline-flex gap-1"><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-app-gray" /><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-app-gray [animation-delay:120ms]" /><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-app-gray [animation-delay:240ms]" /></span></div></div>}
          {criteriaChips.length > 0 && <div className="flex flex-wrap gap-2 pl-2">{criteriaChips.map((c) => <span key={c} className="rounded-full border border-app-border bg-app-bg px-3 py-1.5 text-xs font-medium text-app-gray">{c}</span>)}</div>}
          <div ref={endRef} />
        </div>}
        </div>
        {!inOnboarding && <div className="shrink-0 border-t border-app-border bg-app-card/95 px-4 pb-4 pt-3 backdrop-blur sm:px-7"><div className="mx-auto max-w-3xl"><div className="mb-2 flex max-w-3xl flex-wrap gap-2">{QUICK_PROMPTS.map((prompt) => <button key={prompt} onClick={() => send(prompt)} disabled={busy || isQuotaExhausted(quota)} className="flex items-center gap-1.5 rounded-full border border-app-border bg-app-bg px-3 py-1.5 text-xs text-app-gray hover:border-zinc-400 hover:text-app-text disabled:opacity-40"><span className="line-clamp-1">{prompt}</span><ChevronRight className="h-3.5 w-3.5 shrink-0" /></button>)}</div><div className="rounded-[24px] border border-app-border bg-zinc-100 p-2 shadow-sm dark:bg-zinc-800"><div className="flex items-end gap-2"><textarea value={query} onChange={(e) => { setQuery(e.target.value); if (!e.target.value.trim()) setDictation(null); }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} rows={2} placeholder="Dis-moi ce que tu recherches…" className="min-h-[56px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-app-text outline-none placeholder:text-app-gray" />{voice.state !== 'unsupported' && <button type="button" data-testid="love-mic" onClick={() => (voice.state === 'recording' ? voice.stop() : void voice.start())} disabled={busy || voice.state === 'transcribing'} aria-label={voice.state === 'recording' ? 'Arrêter la dictée' : 'Dicter un message'} title={voice.state === 'denied' ? 'Micro refusé par le navigateur' : voice.state === 'recording' ? 'Arrêter (60 s au plus)' : 'Dicter (relu avant envoi)'} className={`mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-app-border ${voice.state === 'recording' ? 'bg-red-500 text-white' : 'text-app-text hover:bg-app-card'} disabled:opacity-40`}>{voice.state === 'recording' ? <Square className="h-4 w-4" /> : voice.state === 'transcribing' ? <Loader2 className="h-5 w-5 animate-spin" /> : voice.state === 'denied' ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}</button>}<button onClick={() => send()} disabled={!query.trim() || busy || isQuotaExhausted(quota)} aria-label="Envoyer" title="Envoyer" className="mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"><Send className="h-5 w-5" /></button></div></div>{(voice.state === 'denied' || voice.error) && <p role="status" className="mt-2 text-center text-[11px] text-red-600">{voice.state === 'denied' ? 'Micro refusé : autorise-le dans ton navigateur, ou écris ton message.' : voice.error}</p>}{dictation && <p className="mt-2 text-center text-[11px] text-app-gray">Texte dicté : relis-le et corrige-le si besoin avant d’envoyer.</p>}<p className="mt-2 text-center text-[11px] text-app-gray">Entrée pour envoyer · Maj+Entrée pour aller à la ligne · consentement et blocages toujours respectés</p></div></div>}
        </div>
        {/* Rail droit - historique rétractable */}
        {historyOpen && (
          <aside className="hidden w-72 shrink-0 flex-col border-l border-app-border bg-app-muted/40 p-4 xl:flex">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setHistoryOpen(false)} aria-label="Masquer l’historique" title="Masquer l’historique" className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 hover:bg-app-card"><PanelRightClose className="h-4 w-4" /></button>
              <p className="text-xs font-bold uppercase tracking-wider text-app-gray">Historique</p>
              <button type="button" onClick={newChat} aria-label="Nouvelle discussion" title="Nouvelle discussion" className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg border border-app-border text-zinc-700 hover:bg-app-card"><Plus className="h-4 w-4" /></button>
            </div>
            <div className="hide-scrollbar mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              {history.length === 0 ? (
                <p className="text-[11px] text-app-gray">Aucune conversation pour l’instant. Lancez-en une avec +.</p>
              ) : history.map((item) => (
                <div key={item.id} className="flex items-center gap-1 rounded-lg border border-app-border bg-app-card px-2 py-2">
                  <button type="button" onClick={() => selectConversation(item.id)} className="min-w-0 flex-1 text-left hover:text-app-text">
                    <span className="line-clamp-2 block text-xs font-semibold text-app-text">{item.title}</span>
                    <span className="mt-0.5 block text-[10px] text-app-gray">{new Date(item.createdAt).toLocaleDateString()}</span>
                  </button>
                  <button type="button" onClick={() => removeConversation(item.id)} aria-label={`Effacer la conversation « ${item.title} »`} title="Effacer cette conversation" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </aside>
        )}
      </section>
      {activeMatches.length > 0 && <section className="mt-6"><div className="mb-3"><p className="text-xs font-bold uppercase tracking-wider text-[#e77259]">Tes connexions</p><h2 className="mt-1 text-xl font-semibold text-app-text">Matchs Love actifs</h2></div><LoveActiveMatches matches={activeMatches} setSelectedMatch={() => undefined} onOpenChat={(match) => openChatWith(match.id, true)} /></section>}
      {Object.keys(liked).length > 0 && <p className="mt-4 text-center text-xs text-app-gray">Ton intérêt a été envoyé. S’il est réciproque, votre connexion Love apparaîtra dans tes matchs actifs.</p>}
          </div>
        )}
        </div>
    </main>
  );
};
