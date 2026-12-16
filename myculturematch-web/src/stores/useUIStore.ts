import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PublicDocSection } from '@/src/lib/router';

interface UIState {
  isSidebarOpen: boolean;
  isSidebarCollapsed: boolean;
  searchQuery: string;
  activeTab: string;
  toggleSidebar: () => void;
  toggleSidebarCollapse: () => void;
  setSearchQuery: (query: string) => void;
  setActiveTab: (tab: string) => void;
  notificationsCount: number;
  setNotificationsCount: (count: number | ((prev: number) => number)) => void;
  showCreateTribeModal: boolean;
  setShowCreateTribeModal: (show: boolean) => void;
  /** Message d'erreur de création de tribu (nom/tag déjà pris, limite atteinte…). */
  tribeCreateError: string | null;
  setTribeCreateError: (error: string | null) => void;
  likedPosts: string[];
  toggleLikedPost: (postId: string) => void;
  isChatOpen: boolean;
  openChat: () => void;
  /** Conversation à ouvrir directement (profil, partage, etc.). */
  pendingConversationId: string | null;
  openChatWith: (conversationId: string) => void;
  clearPendingConversation: () => void;
  closeChat: () => void;
  /** Onglet actif du popup Messages : conversations Love ou Friends. */
  chatScope: 'friends' | 'love';
  setChatScope: (scope: 'friends' | 'love') => void;
  /** Conversations ouvertes depuis Love, à afficher dans l'onglet Love. */
  loveConversationIds: string[];
  markLoveConversation: (id: string) => void;
  openLoveChat: (conversationId?: string) => void;
  /** Popup de connexion ouverte depuis le home en mode visiteur. */
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  /** Section documentaire affichée dans l'onglet Docs (non persistée). */
  docsSection: PublicDocSection;
  setDocsSection: (section: PublicDocSection) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      isSidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
      isSidebarCollapsed: false,
      searchQuery: '',
      activeTab: 'Feed',
      toggleSidebar: () => set((s) => ({ isSidebarOpen: !s.isSidebarOpen })),
      toggleSidebarCollapse: () => set((s) => ({ isSidebarCollapsed: !s.isSidebarCollapsed })),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setActiveTab: (activeTab) => set({ activeTab, isSidebarCollapsed: false }),
      notificationsCount: 0,
      setNotificationsCount: (notificationsCount) =>
        set((s) => {
          const next =
            typeof notificationsCount === 'function' ? notificationsCount(s.notificationsCount) : notificationsCount;
          // Inchangé : on retourne le même état → zustand n'informe personne (pas de boucle).
          return next === s.notificationsCount ? s : { notificationsCount: next };
        }),
      showCreateTribeModal: false,
      setShowCreateTribeModal: (showCreateTribeModal) => set({ showCreateTribeModal }),
      tribeCreateError: null,
      setTribeCreateError: (tribeCreateError) => set({ tribeCreateError }),
      likedPosts: [],
      toggleLikedPost: (postId) => set((s) => {
        const has = s.likedPosts.includes(postId);
        return {
          likedPosts: has
            ? s.likedPosts.filter((id) => id !== postId)
            : [...s.likedPosts, postId],
        };
      }),
      isChatOpen: false,
      openChat: () => set({ isChatOpen: true, chatScope: 'friends' }),
      pendingConversationId: null,
      openChatWith: (pendingConversationId) => set({
        isChatOpen: true, chatScope: 'friends', pendingConversationId,
      }),
      clearPendingConversation: () => set({ pendingConversationId: null }),
      closeChat: () => set({ isChatOpen: false }),
      chatScope: 'friends',
      setChatScope: (chatScope) => set({ chatScope }),
      loveConversationIds: [],
      markLoveConversation: (id) => set((s) => (
        id && !s.loveConversationIds.includes(id)
          ? { loveConversationIds: [...s.loveConversationIds, id] }
          : s
      )),
      openLoveChat: (conversationId) => set((s) => ({
        isChatOpen: true,
        chatScope: 'love',
        loveConversationIds: conversationId && !s.loveConversationIds.includes(conversationId)
          ? [...s.loveConversationIds, conversationId]
          : s.loveConversationIds,
      })),
      isAuthModalOpen: false,
      openAuthModal: () => set({ isAuthModalOpen: true }),
      closeAuthModal: () => set({ isAuthModalOpen: false }),
      docsSection: 'confidentialite',
      setDocsSection: (docsSection) => set({ docsSection }),
    }),
    {
      name: 'ui-store',
      // Seules les préférences d'interface sont persistées (#360). Les données
      // métier (likedPosts, notificationsCount, références de conversations…)
      // ne le sont plus : elles sont relues au serveur (réconciliation du feed,
      // compteurs de notifications) et ne doivent jamais fuiter d'un compte
      // à l'autre au rechargement.
      version: 1,
      partialize: (state) => ({ isSidebarCollapsed: state.isSidebarCollapsed }),
      // v0 → v1 : l'ancien blob contenait tout l'état, champs métier inclus.
      // On n'en garde que la préférence d'interface ; le reste est purgé dès
      // la prochaine écriture du store.
      migrate: (persisted) => {
        const previous = persisted as Partial<UIState> | undefined;
        return { isSidebarCollapsed: previous?.isSidebarCollapsed ?? false };
      },
      merge: (persisted, current) => ({
        ...current,
        isSidebarCollapsed: (persisted as { isSidebarCollapsed?: boolean } | undefined)?.isSidebarCollapsed ?? current.isSidebarCollapsed,
        isAuthModalOpen: false,
        chatScope: 'friends',
      }),
    },
  )
);
