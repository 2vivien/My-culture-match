import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LoveSearchResult } from '@/src/types/love';

export interface LoveChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  criteria?: string[];
  results?: LoveSearchResult[];
}

interface LoveHistoryState {
  messages: LoveChatMessage[];
  setMessages: (value: LoveChatMessage[] | ((prev: LoveChatMessage[]) => LoveChatMessage[])) => void;
  removeMessage: (id: string) => void;
  clear: () => void;
}

/**
 * Historique Love conservé entre les navigations et les rechargements.
 * Le but d'un historique est de durer : rien n'est effacé automatiquement.
 */
export const useLoveHistoryStore = create<LoveHistoryState>()(
  persist(
    (set) => ({
      messages: [],
      setMessages: (value) => set((state) => ({
        messages: typeof value === 'function' ? value(state.messages) : value,
      })),
      removeMessage: (id) => set((state) => ({ messages: state.messages.filter((m) => m.id !== id) })),
      clear: () => set({ messages: [] }),
    }),
    { name: 'mcm-love-history' },
  ),
);
