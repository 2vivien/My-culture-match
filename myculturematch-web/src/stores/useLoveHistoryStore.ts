import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LoveSearchResult } from '@/src/types/love';

export interface LoveChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  criteria?: string[];
  results?: LoveSearchResult[];
  /** Proposition de recherche en attente du clic de l'utilisateur (#345). */
  proposal?: { criteria: Record<string, unknown>; token: string; used?: boolean };
}

export interface LoveConversation {
  id: string;
  title: string;
  createdAt: string;
  messages: LoveChatMessage[];
}

const welcome = (): LoveChatMessage => ({
  id: 'welcome',
  role: 'assistant',
  content: 'Salut. Je vais t’aider à trouver des personnes qui correspondent vraiment à ce que tu recherches. Dis-moi simplement le type de personne que tu aimerais rencontrer.',
});

const titleOf = (messages: LoveChatMessage[]) =>
  messages.find((m) => m.role === 'user')?.content.slice(0, 48) ?? 'Nouvelle conversation';

interface LoveHistoryState {
  /** Messages de la conversation ouverte. */
  messages: LoveChatMessage[];
  /** Historique des conversations, conservé le plus longtemps possible. */
  conversations: LoveConversation[];
  activeId: string;
  setMessages: (value: LoveChatMessage[] | ((prev: LoveChatMessage[]) => LoveChatMessage[])) => void;
  newConversation: () => void;
  selectConversation: (id: string) => void;
  removeConversation: (id: string) => void;
}

/** Historique Love : une liste de conversations (façon ChatGPT), pas un fil plat de messages. */
export const useLoveHistoryStore = create<LoveHistoryState>()(
  persist(
    (set, get) => ({
      messages: [welcome()],
      conversations: [],
      activeId: 'active',
      setMessages: (value) => set((state) => {
        const next = typeof value === 'function' ? value(state.messages) : value;
        const existing = state.conversations.find((c) => c.id === state.activeId);
        const conversation: LoveConversation = {
          id: state.activeId,
          title: existing?.title ?? titleOf(next),
          createdAt: existing?.createdAt ?? new Date().toISOString(),
          messages: next,
        };
        return {
          messages: next,
          conversations: existing
            ? state.conversations.map((c) => c.id === state.activeId ? conversation : c)
            : [...state.conversations, conversation],
        };
      }),
      newConversation: () => set((state) => {
        const current = state.conversations.find((c) => c.id === state.activeId);
        const saved = current ?? (state.messages.some((m) => m.role === 'user')
          ? { id: state.activeId, title: titleOf(state.messages), createdAt: new Date().toISOString(), messages: state.messages }
          : null);
        const nextId = `conv-${Date.now()}`;
        return {
          messages: [welcome()],
          activeId: nextId,
          conversations: saved
            ? [...state.conversations.filter((c) => c.id !== state.activeId), saved, { id: nextId, title: 'Nouvelle conversation', createdAt: new Date().toISOString(), messages: [welcome()] }]
            : [...state.conversations, { id: nextId, title: 'Nouvelle conversation', createdAt: new Date().toISOString(), messages: [welcome()] }],
        };
      }),
      selectConversation: (id) => {
        const conversation = get().conversations.find((c) => c.id === id);
        if (conversation) set({ activeId: id, messages: conversation.messages });
      },
      removeConversation: (id) => set((state) => {
        const conversations = state.conversations.filter((c) => c.id !== id);
        if (id !== state.activeId) return { conversations };
        return { conversations, messages: [welcome()], activeId: `conv-${Date.now()}` };
      }),
    }),
    { name: 'mcm-love-history-v2' },
  ),
);
