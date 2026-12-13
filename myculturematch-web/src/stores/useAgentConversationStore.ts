import { create } from 'zustand';

/**
 * #349 — Cache mémoire des conversations de l'agent, une entrée par surface (love, onboarding,
 * messaging). Le serveur fait foi (#346) : rien n'est persisté dans le navigateur.
 */
export type AgentSurface = 'love' | 'onboarding' | 'messaging';

export interface AgentChatMessageCore {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
  /** Identifiant d'envoi, réutilisé tel quel à chaque nouvel essai : le serveur ne compte qu'un message. */
  clientMessageId?: string;
  /** `sending` pendant l'envoi, `failed` si la réponse n'est pas arrivée (réessai possible). */
  status?: 'sending' | 'failed';
}

export interface AgentChatMessage extends AgentChatMessageCore {
  /** Données propres à la surface (critères, cartes, proposition…), jamais relues du serveur. */
  [extra: string]: unknown;
}

export interface AgentConversationSummary { id: string; title: string; createdAt: string }

export interface SurfaceState {
  messages: AgentChatMessage[];
  conversations: AgentConversationSummary[];
  activeId: string | null;
  /** Vrai tant qu'une page plus ancienne peut exister côté serveur. */
  hasOlder: boolean;
}

/**
 * #346 — Ancienne clé de l'historique Love persisté dans le navigateur. Il n'est pas migré :
 * la source de vérité est le serveur, et ce cache local est purgé au démarrage.
 */
export const LEGACY_LOVE_HISTORY_KEY = 'mcm-love-history-v2';
try { globalThis.localStorage?.removeItem(LEGACY_LOVE_HISTORY_KEY); } catch { /* stockage indisponible */ }

export const emptySurface = (): SurfaceState => ({ messages: [], conversations: [], activeId: null, hasOlder: false });

interface AgentConversationState {
  surfaces: Partial<Record<AgentSurface, SurfaceState>>;
  patch: (surface: AgentSurface, fn: (state: SurfaceState) => Partial<SurfaceState>) => void;
}

export const useAgentConversationStore = create<AgentConversationState>()((set) => ({
  surfaces: {},
  patch: (surface, fn) => set((state) => {
    const current = state.surfaces[surface] ?? emptySurface();
    return { surfaces: { ...state.surfaces, [surface]: { ...current, ...fn(current) } } };
  }),
}));
