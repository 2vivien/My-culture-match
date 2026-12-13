import { create } from 'zustand';
import type { LoveSearchResult } from '@/src/types/love';

export interface LoveChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  criteria?: string[];
  results?: LoveSearchResult[];
  /** Sélection d'où viennent ces cartes : toute action s'y rattache (#347). */
  snapshotId?: string;
  /** Proposition de recherche en attente du clic de l'utilisateur (#345). */
  proposal?: { snapshotId: string; used?: boolean };
}

/** Entrée de l'historique : la conversation elle-même vit côté serveur (#346). */
export interface LoveConversationSummary {
  id: string;
  title: string;
  createdAt: string;
}

/**
 * #346 — Ancienne clé de l'historique persisté dans le navigateur. Il n'est pas migré :
 * la source de vérité est le serveur, et ce cache local est purgé au démarrage.
 */
export const LEGACY_LOVE_HISTORY_KEY = 'mcm-love-history-v2';
try { globalThis.localStorage?.removeItem(LEGACY_LOVE_HISTORY_KEY); } catch { /* stockage indisponible */ }

const welcome = (): LoveChatMessage => ({
  id: 'welcome',
  role: 'assistant',
  content: 'Salut. Je vais t’aider à trouver des personnes qui correspondent vraiment à ce que tu recherches. Dis-moi simplement le type de personne que tu aimerais rencontrer.',
});

interface LoveHistoryState {
  /** Messages de la conversation ouverte. */
  messages: LoveChatMessage[];
  /** Historique des conversations (cache de GET /agent/conversations). */
  conversations: LoveConversationSummary[];
  /** Conversation serveur ouverte ; null tant que le premier message n'est pas parti. */
  activeId: string | null;
  setMessages: (value: LoveChatMessage[] | ((prev: LoveChatMessage[]) => LoveChatMessage[])) => void;
  /** Enregistre la conversation créée par le serveur au premier tour. */
  attachConversation: (summary: LoveConversationSummary) => void;
  setConversations: (list: LoveConversationSummary[]) => void;
  openConversation: (id: string, messages: LoveChatMessage[]) => void;
  newConversation: () => void;
  removeConversation: (id: string) => void;
}

/** Historique Love : cache mémoire seulement, jamais persisté dans le navigateur (#346). */
export const useLoveHistoryStore = create<LoveHistoryState>()((set) => ({
  messages: [welcome()],
  conversations: [],
  activeId: null,
  setMessages: (value) => set((state) => ({ messages: typeof value === 'function' ? value(state.messages) : value })),
  attachConversation: (summary) => set((state) => ({
    activeId: summary.id,
    conversations: state.conversations.some((c) => c.id === summary.id) ? state.conversations : [summary, ...state.conversations],
  })),
  setConversations: (list) => set((state) => {
    // Le serveur fait foi ; on garde seulement les conversations créées depuis et pas encore listées.
    const known = new Set(list.map((c) => c.id));
    return { conversations: [...state.conversations.filter((c) => !known.has(c.id) && c.id === state.activeId), ...list] };
  }),
  openConversation: (id, messages) => set({ activeId: id, messages: [welcome(), ...messages] }),
  newConversation: () => set({ activeId: null, messages: [welcome()] }),
  removeConversation: (id) => set((state) => ({
    conversations: state.conversations.filter((c) => c.id !== id),
    ...(id === state.activeId ? { activeId: null, messages: [welcome()] } : {}),
  })),
}));
