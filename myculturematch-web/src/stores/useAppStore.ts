import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CurrentUser } from '@/src/types/user';
import {
  defaultProfileDetails,
  type ProfileDetails,
} from '@/src/lib/onboarding.schemas';

export type ProfileTabId = 'About' | 'Posts' | 'Comments' | 'Saved';

interface AppState {
  theme: 'light' | 'dark';
  locale: string;
  feedSort: string;
  feedCulture: string;
  feedCountry: string;
  currentUser: CurrentUser;
  selectedProfileUserId: string;
  selectedTribeId: string | null;
  /** Publication ouverte dans la page détail (/post/:id). */
  selectedPostId: string | null;
  profileActiveTab: ProfileTabId;
  isAuthenticated: boolean;
  /** Vrai une fois la session du cookie vérifiée au chargement (connectée ou non). */
  authChecked: boolean;
  setAuthChecked: (authChecked: boolean) => void;
  isOnboarded: boolean;
  email: string;
  profileDetails: ProfileDetails;
  toggleTheme: () => void;
  setLocale: (locale: string) => void;
  setFeedSort: (sort: string) => void;
  setFeedCulture: (culture: string) => void;
  setFeedCountry: (country: string) => void;
  setSelectedProfileUserId: (id: string) => void;
  setSelectedTribeId: (id: string | null) => void;
  setSelectedPostId: (id: string | null) => void;
  setProfileActiveTab: (tab: ProfileTabId) => void;
  setAuthenticated: (auth: boolean) => void;
  setOnboarded: (onboarded: boolean) => void;
  setEmail: (email: string) => void;
  updateProfileDetail: <K extends keyof ProfileDetails>(field: K, value: ProfileDetails[K]) => void;
  /** Remplace les détails par ceux renvoyés par l'API (source de vérité). */
  setProfileDetails: (details: ProfileDetails) => void;
  resetProfileDetails: () => void;
  loginUser: (user: Partial<CurrentUser>) => void;
  logout: () => void;
  joinTribe: (tribeName: string) => void;
}

const defaultUser: CurrentUser = {
  id: 'user-current',
  name: 'Utilisateur',
  username: 'user',
  avatar: '',
  locale: 'fr',
  level: 1,
  glow: 'orange',
  location: '',
  country: '',
  tribes: [],
  postsCount: 0,
  culturesCount: 0,
  tribesCount: 0,
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'light',
      locale: 'English',
      feedSort: 'Best',
      feedCulture: 'Everywhere',
      feedCountry: 'Everywhere',
      currentUser: defaultUser,
      selectedProfileUserId: 'user-current',
  selectedTribeId: null,
  selectedPostId: null,
  setSelectedPostId: (selectedPostId) => set({ selectedPostId }),
      profileActiveTab: 'Posts',
      isAuthenticated: false,
      authChecked: false,
      setAuthChecked: (authChecked) => set({ authChecked }),
      isOnboarded: false,
      email: '',
      profileDetails: defaultProfileDetails,
      toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
      setLocale: (locale) => set({ locale }),
      setFeedSort: (feedSort) => set({ feedSort }),
      setFeedCulture: (feedCulture) => set({ feedCulture }),
      setFeedCountry: (feedCountry) => set({ feedCountry }),
      setSelectedProfileUserId: (id) => set({ selectedProfileUserId: id }),
  setSelectedTribeId: (id) => set({ selectedTribeId: id }),
      setProfileActiveTab: (profileActiveTab) => set({ profileActiveTab }),
      setAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
      setOnboarded: (isOnboarded) => set({ isOnboarded }),
      setEmail: (email) => set({ email }),
      updateProfileDetail: (field, value) => set((state) => ({
        profileDetails: { ...state.profileDetails, [field]: value },
      })),
      setProfileDetails: (profileDetails) => set({ profileDetails }),
      resetProfileDetails: () => set({ profileDetails: defaultProfileDetails }),
      loginUser: (user) => set((state) => ({
        isAuthenticated: true,
        currentUser: { ...state.currentUser, ...user }
      })),
      logout: () => set({ isAuthenticated: false, isOnboarded: false, profileDetails: defaultProfileDetails, currentUser: defaultUser }),
      joinTribe: (tribeName) => set((s) => ({
        currentUser: {
          ...s.currentUser,
          tribes: s.currentUser.tribes.includes(tribeName)
            ? s.currentUser.tribes
            : [...s.currentUser.tribes, tribeName],
          tribesCount: s.currentUser.tribes.includes(tribeName)
            ? s.currentUser.tribesCount
            : s.currentUser.tribesCount + 1
        }
      })),
    }),
    {
      name: 'app-store',
      // Ne persister que les préférences : jamais de données personnelles d'onboarding.
      partialize: (state) => ({
        theme: state.theme,
        locale: state.locale,
        feedSort: state.feedSort,
        feedCulture: state.feedCulture,
        feedCountry: state.feedCountry,
      }),
    }
  )
);
