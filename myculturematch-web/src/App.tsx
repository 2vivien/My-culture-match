import { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { authService } from './services/authService';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { MainFeedColumn } from './components/feed/MainFeedColumn';
import { RightPanel } from './components/RightPanel';
import { ProfilePage } from './components/profile/ProfilePage';
import { ChatPopup } from './components/chat/ChatPopup';
import { ExploreColumn } from './components/explore/ExploreColumn';
import { TribuDetailView } from './components/explore/TribuDetailView';
import { TribuSettingsView } from './components/explore/TribuSettingsView';
import { CreatePostView } from './components/feed/CreatePostView';
import { PostDetailPage } from './components/feed/PostDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { FollowsPage } from './pages/FollowsPage';
import { LoveRequestsPage } from './pages/LoveRequestsPage';
import { SearchPage } from './pages/SearchPage';
import { ManageCommunitiesPage } from './pages/ManageCommunitiesPage';
import { ManageCommunityPage } from './pages/ManageCommunityPage';
import { LoveColumn } from './components/explore/LoveColumn';
import { CreateTribeModal } from './components/explore/CreateTribeModal';
import { useAppStore } from './stores/useAppStore';
import { useUIStore } from './stores/useUIStore';
import { startRouter } from './lib/router';
import { cn } from './lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { AuthModal } from './components/auth/AuthModal';
import { OnboardingPage } from './pages/OnboardingPage';
import { PeopleNearbyMapV2 } from './components/map/PeopleNearbyMapV2';
import { AdminPage } from './pages/AdminPage';
import FlagWarPage from './pages/FlagWarPage';
import { AboutPage } from './pages/AboutPage';
import { DocsPage } from './pages/DocsPage';
import { ShareLinkPage } from './pages/ShareLinkPage';
import { usePublicShareRoute } from './hooks/usePublicShareRoute';
import { navigate } from './lib/router';

export default function App() {
  // #342 : lu avant la garde auth — /partage/:token reste consultable sans compte.
  const shareToken = usePublicShareRoute();
  const { theme, isAuthenticated, isOnboarded, authChecked } = useAppStore();
  const { activeTab, openAuthModal } = useUIStore();
  const isFeedTab = activeTab === 'Feed' || activeTab === 'Home' || activeTab === 'Popular' || activeTab === 'New';
  // Onglets publics (rendus sans session) ; tout le reste est réservé aux membres.
  const isPublicTab = isFeedTab || ['About', 'Docs', 'Search', 'Profil', 'PostDetail', 'Tribu', 'FlagWars'].includes(activeTab);

  useEffect(() => {
    // Page publique : ni session, ni routeur applicatif — aucun appel hors le GET du lien.
    if (shareToken !== null) return;
    authService.restoreSession();
    // Routeur History API : deep-links (/profil/:id, /tribu/:id, ...) + back/forward navigateur.
    // Les stores sont abonnés au routeur : l'URL se met à jour à chaque navigation.
    startRouter();
  }, []);

  // Un visiteur non connecté qui ouvre une page réservée aux membres est
  // ramené au fil d'accueil, où il peut se connecter depuis le navbar.
  // On attend la vérification de la session : sinon un lien direct (/love…) d'un membre
  // connecté repartait à l'accueil avant que son cookie ait été relu.
  useEffect(() => {
    if (shareToken !== null) return; // la page publique ne déclenche aucune redirection
    if (!authChecked) return;
    if (!isAuthenticated && !isPublicTab) {
      navigate('Home');
    }
  }, [authChecked, isAuthenticated, isPublicTab, shareToken]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Page publique standalone : aucun chrome applicatif (sidebar/nav) et aucune garde auth.
  if (shareToken !== null) {
    return (
      <QueryClientProvider client={queryClient}>
        <ShareLinkPage token={shareToken} />
      </QueryClientProvider>
    );
  }

  // Session en cours de restauration sur une page membre (lien direct Love/Maps/
  // Settings…) : on attend la relecture plutôt que de rendre le contenu membre —
  // l'URL est conservée, le membre atterrit sur son onglet une fois la session
  // confirmée, le visiteur est ramené à l'accueil par la garde ci-dessus.
  if (!authChecked && !isPublicTab) {
    return (
      <QueryClientProvider client={queryClient}>
        <div role="status" className="flex h-screen w-full items-center justify-center bg-[#FEFEFE] dark:bg-zinc-950">
          <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">Chargement de ta session…</p>
        </div>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      {/* L'onboarding est rendu hors d'AnimatePresence : en mode « wait », la sortie de l'app
          ne se terminait jamais après une inscription et l'écran restait blanc. */}
      {authChecked && isAuthenticated && !isOnboarded ? (
        <motion.div key="onboarding" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full h-full">
          <OnboardingPage />
        </motion.div>
      ) : (
      <AnimatePresence mode="wait">
        {activeTab === 'About' ? (
          <motion.div
            key="about"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full h-full overflow-y-auto bg-[#FEFEFE] dark:bg-[#0d1117]"
          >
            <AboutPage />
          </motion.div>
        ) : (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              'h-screen w-full flex overflow-hidden font-sans transition-colors duration-300',
              theme === 'dark' ? 'dark bg-zinc-950 text-white' : 'bg-[#FEFEFE] text-app-black dark:text-zinc-100'
            )}
          >
            <Sidebar />

            <div className="flex-1 flex flex-col h-full overflow-hidden">
              <Header />

              <div className={cn(
                "flex-1 overflow-hidden flex",
                "px-4 md:px-10 pb-4 gap-8",
                activeTab === 'PostDetail' && 'bg-zinc-100/70 dark:bg-zinc-900/30 rounded-2xl'
              )}>
                {activeTab === 'Feed' || activeTab === 'Home' || activeTab === 'Popular' || activeTab === 'New' ? (
                  <MainFeedColumn />
                ) : activeTab === 'Maps' ? (
                  <div className="min-w-0 flex-1 h-full"><PeopleNearbyMapV2 /></div>
                ) : activeTab === 'FlagWars' ? (
                  <div className="min-w-0 flex-1 h-full"><FlagWarPage /></div>
                ) : activeTab === 'Love' ? (
                  <LoveColumn />
                ) : activeTab === 'LoveRequests' ? (
                  <LoveRequestsPage />
                ) : activeTab === 'Profil' ? (
                  <ProfilePage />
                ) : activeTab === 'Search' ? (
                  <SearchPage />
                ) : activeTab === 'Explore' ? (
                  <ExploreColumn />
                ) : activeTab === 'Tribu' ? (
                  <TribuDetailView />
                ) : activeTab === 'CommunityManage' ? (
                  <ManageCommunityPage />
                ) : activeTab === 'CommunitiesManage' ? (
                  <ManageCommunitiesPage />
                ) : activeTab === 'TribuSettings' ? (
                  <TribuSettingsView />
                ) : activeTab === 'Create' ? (
                  <CreatePostView />
                ) : activeTab === 'PostDetail' ? (
                  <PostDetailPage />
                ) : activeTab === 'Notifications' ? (
                  <NotificationsPage />
                ) : activeTab === 'Follows' || activeTab === 'Friends' ? (
                  <FollowsPage />
                ) : activeTab === 'Settings' ? (
                  <SettingsPage />
                ) : activeTab === 'Admin' ? (
                  <AdminPage />
                ) : activeTab === 'Docs' ? (
                  <motion.div
                    key="docs"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="flex-1 flex flex-col overflow-hidden"
                  >
                    <DocsPage />
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3 }}
                    className="flex-1 flex flex-col items-center justify-center p-8 text-center"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-4">
                      <div className="w-3 h-3 bg-app-black dark:bg-white rounded-full animate-bounce" />
                    </div>
                    <h2 className="font-bold text-lg text-app-black dark:text-white">
                      {activeTab} module is loading
                    </h2>
                    <p className="text-sm text-app-gray max-w-md mt-1">
                      We are preparing intercultural insights and matchmaking resources for your community. Check back shortly!
                    </p>
                  </motion.div>
                )}

                {(activeTab === 'Home' || activeTab === 'Feed' || activeTab === 'Popular' || activeTab === 'New') && <RightPanel />}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      )}
      {/* Home accessible sans compte : la connexion s'ouvre en popup, sans changer de page. */}
      <AuthModal />
      <ChatPopup />
      <CreateTribeModal />
    </QueryClientProvider>
  );
}
