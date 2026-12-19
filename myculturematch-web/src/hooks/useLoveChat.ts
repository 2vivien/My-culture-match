import { useEffect, useMemo, useRef, useState } from 'react';
import { useAgentConversation, type AgentAudioMeta } from '@/src/hooks/useAgentConversation';
import { useVoiceInput } from '@/src/hooks/useVoiceInput';
import { useUIStore } from '@/src/stores/useUIStore';
import { chatService } from '@/src/services/chat.service';
import { loveService, type LoveCandidateAction, type LoveConversationResponse } from '@/src/services/loveService';
import { ApiError } from '@/src/services/api';
import { chipLabels } from '@/src/lib/loveChips';
import { isQuotaExhausted } from '@/src/lib/loveQuota';
import type { LoveSearchQuota, LoveSearchResult } from '@/src/types/love';

const WELCOME = 'Salut. Je vais t’aider à trouver des personnes qui correspondent vraiment à ce que tu recherches. Dis-moi simplement le type de personne que tu aimerais rencontrer.';

export type ChatRole = 'user' | 'assistant';
export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  criteria?: string[];
  results?: LoveSearchResult[];
  snapshotId?: string;
  proposal?: { snapshotId: string; used?: boolean };
  clientMessageId?: string;
  status?: 'sending' | 'failed';
};

export const useLoveChat = () => {
  const { openLoveChat } = useUIStore();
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
  const appendMessage = (content: string) => setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', content }]);
  const [query, setQuery] = useState('');
  // #349-c : dictée relue dans le champ ; ses métadonnées partent avec le message, jamais l'audio.
  const [dictation, setDictation] = useState<AgentAudioMeta | null>(null);
  const voice = useVoiceInput((text, audio) => { setQuery((q) => (q.trim() ? `${q.trim()} ${text}` : text)); setDictation(audio); });
  const handleQueryChange = (text: string) => { setQuery(text); if (!text.trim()) setDictation(null); };
  const [results, setResults] = useState<LoveSearchResult[]>([]);
  const [quota, setQuota] = useState<LoveSearchQuota>({ limit: 20, used: 0, remaining: 20 });
  const [loading, setLoading] = useState(false);
  const busy = loading || conv.sending;
  const [typing, setTyping] = useState(false);
  const [justStarted, setJustStarted] = useState(false);
  const [criteriaChips, setCriteriaChips] = useState<string[]>([]);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [passed, setPassed] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { loveService.getSearchQuota().then(setQuota).catch(() => undefined); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, typing]);

  const send = async (text = query) => {
    if (!text.trim() || busy || isQuotaExhausted(quota)) return;
    const extra = dictation && text === query ? { channel: 'audio_transcript' as const, audio: dictation } : {};
    setJustStarted(false); setQuery(''); setDictation(null); setTyping(true);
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
        appendMessage('Tu avais déjà répondu pour ce profil : rien n’a changé.');
        return;
      }
      setLiked((v) => ({ ...v, [id]: true }));
      if (out.matched) appendMessage('C’est réciproque : votre conversation est ouverte.');
    } catch (e) {
      appendMessage(e instanceof Error ? e.message : 'Impossible d’envoyer ton intérêt.');
    }
  };
  const pass = (snapshotId: string | undefined, id: string) => {
    // La carte disparaît tout de suite ; l'appel est idempotent et peut être rejoué sans effet double.
    // S'il est refusé (sélection expirée…), la carte revient : rien n'a été enregistré.
    if (snapshotId) {
      void loveService.actOnCandidate(snapshotId, { candidateId: id, action: 'pass', idempotencyKey: keyFor(snapshotId, id, 'pass') }).catch((e: unknown) => {
        setPassed((v) => { const next = { ...v }; delete next[id]; return next; });
        appendMessage(e instanceof Error ? e.message : 'Impossible de passer ce profil pour le moment.');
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
      appendMessage(content);
    }
  };
  const resetView = () => { setResults([]); setCriteriaChips([]); setPassed({}); setLiked({}); };
  const newChat = () => { conv.startNew(); resetView(); setQuery(''); setDictation(null); setTyping(false); setJustStarted(true); };
  /** Rouvre une conversation : les messages sont relus côté serveur (texte uniquement). */
  const selectConversation = async (id: string) => {
    if (id === conv.activeId) return;
    resetView();
    try { await conv.open(id); } catch (e) {
      appendMessage(e instanceof Error ? e.message : 'Impossible de rouvrir cette conversation.');
    }
  };
  /** Supprime la conversation côté serveur (messages et signaux), puis du cache local. */
  const removeConversation = async (id: string) => {
    try {
      if (id === conv.activeId) resetView();
      await conv.remove(id);
    } catch (e) {
      appendMessage(e instanceof Error ? e.message : 'Impossible d’effacer cette conversation.');
    }
  };
  /** Dernière réponse issue du moteur, vide comprise : seules ses cartes restent affichées (#345). */
  const visibleResults = useMemo(() => results.filter((r) => !passed[r.id]), [results, passed]);
  const lastResultsId = useMemo(() => [...messages].reverse().find((m) => m.role === 'assistant' && m.results !== undefined)?.id, [messages]);
  const lastProposalId = useMemo(() => [...messages].reverse().find((m) => m.role === 'assistant' && (m.proposal || m.results !== undefined))?.id, [messages]);

  return {
    messages, appendMessage, conversations: conv.conversations, activeId: conv.activeId,
    hasOlder: conv.hasOlder, loadingOlder: conv.loadingOlder, loadOlder: conv.loadOlder,
    query, handleQueryChange, dictation, voice, quota, busy, typing, justStarted, criteriaChips, liked, passed, showMore: visibleResults.length > 0,
    endRef, send, retrySend, runSearch, like, pass, openChatWith, newChat, selectConversation,
    removeConversation, lastResultsId, lastProposalId,
  };
};
