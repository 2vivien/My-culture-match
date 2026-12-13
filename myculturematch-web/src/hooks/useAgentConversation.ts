import { useCallback, useEffect, useRef, useState } from 'react';
import { agentService, type AgentMessageDto } from '@/src/services/agentService';
import { ApiError } from '@/src/services/api';
import { emptySurface, useAgentConversationStore, type AgentChatMessage, type AgentChatMessageCore, type AgentConversationSummary, type AgentSurface } from '@/src/stores/useAgentConversationStore';

/**
 * #349-a — Client commun des conversations de l'agent (Love, onboarding, messagerie).
 *
 * - L'historique et les messages viennent du serveur ; ce hook n'en garde qu'un cache mémoire.
 * - Chaque message part avec un `clientMessageId` créé une fois et réutilisé à chaque essai :
 *   après une coupure, le réessai ne crée ni second message ni second tour côté serveur.
 * - Un rejeu déjà répondu (409 `AGENT_MESSAGE_REPLAYED`) resynchronise la conversation depuis le serveur.
 * - La surface fournit seulement l'appel du tour (`sendTurn`) et la mise en forme de la réponse.
 */
export const AGENT_PAGE_SIZE = 50;

/** #349-c — Métadonnées d'une dictée (jamais l'audio) ; le texte a été relu par l'utilisateur. */
export type AgentAudioMeta = { durationMs: number; mime: 'audio/webm' | 'audio/ogg'; lang?: string; sttStatus: 'ok' | 'partial' | 'failed'; sttProvider?: string };
export type AgentTurnExtra = { channel?: 'text' | 'audio_transcript'; audio?: AgentAudioMeta };
export type AgentTurnInput = { conversationId?: string; clientMessageId: string; message: string } & AgentTurnExtra;
export type SendOutcome<R> = { ok: true; result: R } | { ok: false; error: unknown; retryable: boolean } | { ok: false; resynced: true };

export interface UseAgentConversationOptions<R extends { conversationId?: string }> {
  /** Message d'accueil affiché en tête d'une conversation, jamais envoyé au serveur. */
  welcome?: string;
  sendTurn: (input: AgentTurnInput) => Promise<R>;
  /** Message de l'agent à afficher pour une réponse (champs propres à la surface compris). */
  toAssistant: (result: R) => Omit<AgentChatMessageCore, 'id' | 'role'>;
  /** Message affiché quand un tour échoue sans réessai possible. */
  errorMessage?: (error: unknown) => string;
}

const welcomeMessage = (content?: string): AgentChatMessage[] => (content ? [{ id: 'welcome', role: 'assistant', content }] : []);

const fromDto = (m: AgentMessageDto): AgentChatMessage | null => (m.role === 'notice' ? null : {
  id: m.id, role: m.role, content: m.content, createdAt: m.createdAt, ...(m.clientMessageId ? { clientMessageId: m.clientMessageId } : {}),
});

/**
 * Coupure réseau, délai, panne serveur, ou tour encore en cours côté serveur (envoi précédent du
 * même message) : le même envoi peut être retenté sans risque.
 */
export const isRetryable = (e: unknown) => !(e instanceof ApiError) || e.status >= 500 || e.status === 408 || e.code === 'AGENT_TURN_IN_PROGRESS';

const replayedConversation = (e: unknown): string | null => {
  if (!(e instanceof ApiError) || e.code !== 'AGENT_MESSAGE_REPLAYED') return null;
  const id = (e.details as { conversationId?: unknown } | undefined)?.conversationId;
  return typeof id === 'string' ? id : null;
};

const newId = () => crypto.randomUUID();

export function useAgentConversation<R extends { conversationId?: string }>(surface: AgentSurface, options: UseAgentConversationOptions<R>) {
  const state = useAgentConversationStore((s) => s.surfaces[surface]) ?? emptySurface();
  const patch = useAgentConversationStore((s) => s.patch);
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const opts = useRef(options);
  opts.current = options;

  const get = useCallback(() => useAgentConversationStore.getState().surfaces[surface] ?? emptySurface(), [surface]);
  const welcome = useCallback(() => welcomeMessage(opts.current.welcome), []);
  const setMessages = useCallback((fn: (messages: AgentChatMessage[]) => AgentChatMessage[]) => {
    patch(surface, (s) => ({ messages: fn(s.messages.length > 0 ? s.messages : welcome()) }));
  }, [patch, surface, welcome]);

  // Liste des conversations : le serveur fait foi, on garde seulement celle ouverte si elle n'y est pas encore.
  const refreshList = useCallback(async () => {
    const list = await agentService.listConversations(surface);
    const known = new Set(list.map((c) => c.id));
    patch(surface, (s) => ({
      conversations: [
        ...s.conversations.filter((c) => !known.has(c.id) && c.id === s.activeId),
        ...list.map((c): AgentConversationSummary => ({ id: c.id, title: c.title ?? 'Conversation', createdAt: c.createdAt })),
      ],
    }));
  }, [patch, surface]);
  useEffect(() => { refreshList().catch(() => undefined); }, [refreshList]);

  /** Ouvre (ou recharge) une conversation : dernière page de messages, du serveur. */
  const open = useCallback(async (id: string) => {
    const rows = await agentService.getMessages(id, { limit: AGENT_PAGE_SIZE });
    const messages = rows.map(fromDto).filter((m): m is AgentChatMessage => m !== null);
    patch(surface, () => ({ activeId: id, messages: [...welcome(), ...messages], hasOlder: rows.length >= AGENT_PAGE_SIZE }));
  }, [patch, surface, welcome]);

  /** Charge la page précédente de la conversation ouverte. */
  const loadOlder = useCallback(async () => {
    const s = get();
    const oldest = s.messages.find((m) => m.createdAt)?.createdAt;
    if (!s.activeId || !s.hasOlder || !oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const rows = await agentService.getMessages(s.activeId, { before: oldest, limit: AGENT_PAGE_SIZE });
      const older = rows.map(fromDto).filter((m): m is AgentChatMessage => m !== null);
      patch(surface, (cur) => {
        const ids = new Set(cur.messages.map((m) => m.id));
        const rest = cur.messages.filter((m) => m.id !== 'welcome');
        return { messages: [...welcome(), ...older.filter((m) => !ids.has(m.id)), ...rest], hasOlder: rows.length >= AGENT_PAGE_SIZE };
      });
    } finally { setLoadingOlder(false); }
  }, [get, loadingOlder, patch, surface, welcome]);

  const startNew = useCallback(() => patch(surface, () => ({ activeId: null, messages: welcome(), hasOlder: false })), [patch, surface, welcome]);

  /** Supprime la conversation côté serveur (messages et signaux), puis du cache. Une 404 vaut suppression. */
  const remove = useCallback(async (id: string) => {
    try { await agentService.deleteConversation(id); } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    patch(surface, (s) => ({
      conversations: s.conversations.filter((c) => c.id !== id),
      ...(id === s.activeId ? { activeId: null, messages: welcome(), hasOlder: false } : {}),
    }));
  }, [patch, surface, welcome]);

  const append = useCallback((message: Omit<AgentChatMessageCore, 'id'> & { id?: string }) => {
    setMessages((m) => [...m, { ...message, id: message.id ?? newId() }]);
  }, [setMessages]);

  /** Envoie (ou renvoie) un message ; `clientMessageId` fourni = réessai du même message. */
  const deliver = useCallback(async (text: string, clientMessageId: string, extra: AgentTurnExtra = {}): Promise<SendOutcome<R>> => {
    const startedIn = get().activeId;
    setSending(true);
    try {
      const result = await opts.current.sendTurn({ conversationId: startedIn ?? undefined, clientMessageId, message: text, ...extra });
      const conversationId = result.conversationId;
      if (startedIn !== get().activeId) return { ok: true, result }; // l'utilisateur a changé de conversation entre-temps
      patch(surface, (s) => ({
        activeId: conversationId ?? s.activeId,
        conversations: conversationId && !s.conversations.some((c) => c.id === conversationId)
          ? [{ id: conversationId, title: text.slice(0, 48), createdAt: new Date().toISOString() }, ...s.conversations]
          : s.conversations,
        messages: [
          ...s.messages.map((m) => (m.clientMessageId === clientMessageId && m.role === 'user' ? { ...m, status: undefined } : m)),
          { ...opts.current.toAssistant(result), id: newId(), role: 'assistant' as const },
        ],
      }));
      return { ok: true, result };
    } catch (error) {
      const replayed = replayedConversation(error);
      if (replayed) {
        // Le serveur a déjà répondu à ce message : on relit la conversation plutôt que de rejouer le tour.
        await open(replayed).catch(() => undefined);
        await refreshList().catch(() => undefined);
        return { ok: false, resynced: true };
      }
      const retryable = isRetryable(error);
      setMessages((m) => {
        const marked = m.map((x) => (x.clientMessageId === clientMessageId && x.role === 'user' ? { ...x, status: retryable ? 'failed' as const : undefined } : x));
        if (retryable) return marked;
        const content = opts.current.errorMessage?.(error) ?? (error instanceof Error ? error.message : 'Message non envoyé.');
        return [...marked, { id: newId(), role: 'assistant', content }];
      });
      return { ok: false, error, retryable };
    } finally { setSending(false); }
  }, [get, open, patch, refreshList, setMessages, surface]);

  const send = useCallback(async (text: string, extra: AgentTurnExtra = {}): Promise<SendOutcome<R> | null> => {
    const clean = text.trim();
    if (!clean || sending) return null;
    const clientMessageId = newId();
    setMessages((m) => [...m, { id: clientMessageId, role: 'user', content: clean, clientMessageId, status: 'sending', turnExtra: extra }]);
    return deliver(clean, clientMessageId, extra);
  }, [deliver, sending, setMessages]);

  /** Renvoie un message en échec avec le même identifiant : un seul message côté serveur. */
  const retry = useCallback(async (clientMessageId: string): Promise<SendOutcome<R> | null> => {
    const failed = get().messages.find((m) => m.clientMessageId === clientMessageId && m.status === 'failed');
    if (!failed || sending) return null;
    setMessages((m) => m.map((x) => (x === failed ? { ...x, status: 'sending' as const } : x)));
    return deliver(failed.content, clientMessageId, (failed.turnExtra as AgentTurnExtra | undefined) ?? {});
  }, [deliver, get, sending, setMessages]);

  // Reprise après coupure : au retour du réseau, le dernier message en échec repart tout seul.
  useEffect(() => {
    const onOnline = () => {
      const failed = [...get().messages].reverse().find((m) => m.role === 'user' && m.status === 'failed');
      if (failed?.clientMessageId) void retry(failed.clientMessageId);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [get, retry]);

  return {
    messages: state.messages.length > 0 ? state.messages : welcome(),
    conversations: state.conversations,
    activeId: state.activeId,
    hasOlder: state.hasOlder,
    sending,
    loadingOlder,
    send, retry, open, loadOlder, startNew, remove, append, setMessages, refreshList,
  };
}
