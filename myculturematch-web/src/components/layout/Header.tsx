import { useState, useRef, useEffect } from 'react';
import { BookOpen, Menu, Search } from 'lucide-react';
import { IconBellFilled, IconBrandSignalFilled, IconLibraryPlusFilled } from '@tabler/icons-react';
import { SearchBar } from './parts/SearchBar';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { UserProfileDropdown } from './parts/UserProfileDropdown';
import { CreateChoiceModal } from './parts/CreateChoiceModal';
import { useUnreadMessagesCount } from '@/src/hooks/useUnreadMessagesCount';

import { AnimatePresence } from 'framer-motion';

/** Documentation publique (Docusaurus) : VITE_DOCS_URL si définie, sinon /docs/ sur le même domaine. */
const DOCS_URL = (import.meta.env.VITE_DOCS_URL as string | undefined)?.trim() || '/docs/';

export const Header = () => {
  const { toggleSidebar, notificationsCount, setActiveTab, openChat, openAuthModal, setShowCreateTribeModal } = useUIStore();
  const { currentUser, isAuthenticated } = useAppStore();
  const { data: unreadMessages } = useUnreadMessagesCount();

  const [showProfile, setShowProfile] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const clickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfile(false);
    };
    document.addEventListener('mousedown', clickOutside);
    return () => document.removeEventListener('mousedown', clickOutside);
  }, []);

  const iconButton =
    'w-10 h-10 flex items-center justify-center text-app-black dark:text-zinc-100 hover:text-zinc-500 dark:hover:text-zinc-400 transition-colors cursor-pointer relative shrink-0';
  const badge =
    'absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-0.5 rounded-full flex items-center justify-center bg-[#e77259] text-[9px] font-black text-white';

  return (
    <header className="h-20 md:h-24 px-4 sm:px-6 md:px-10 flex items-center justify-between gap-4 shrink-0 bg-[#FEFEFE]/85 dark:bg-[#0d1117]/80 backdrop-blur-md sticky top-0 z-40 w-full border-b border-app-border/40 dark:border-zinc-800/40">
      <button
        onClick={toggleSidebar}
        className="md:hidden p-2 w-10 h-10 flex items-center justify-center text-app-black dark:text-zinc-100 cursor-pointer shrink-0"
        title="Menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Visiteur : la documentation est accolée à la barre de recherche, libellé complet. */}
      <div className="relative hidden md:flex flex-1 items-center justify-center gap-3 min-w-0">
        <div className="relative w-full max-w-xl">
          <SearchBar />
        </div>
        {!isAuthenticated && (
          <a
            href={DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Documentation"
            aria-label="Documentation"
            className="h-10 flex items-center gap-2 px-3 lg:px-4 rounded-md bg-zinc-100 dark:bg-zinc-800 text-app-black dark:text-zinc-100 font-bold text-sm hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
          >
            <BookOpen className="w-5 h-5" />
            <span>Documentation</span>
          </a>
        )}
      </div>

      <div className="flex items-center gap-1 sm:gap-2 md:gap-3 relative shrink-0">
        {/* Recherche mobile */}
        <button
          onClick={() => setActiveTab('Search')}
          className={`${iconButton} md:hidden`}
          title="Search"
        >
          <Search className="w-5 h-5" />
        </button>

        {/* Actions de membre : invisibles tant qu'on n'est pas connecté. */}
        {isAuthenticated && (
          <>
            {/* Create — icône Tabler library-plus remplie + texte, sans contour */}
            <button
              onClick={() => setCreateOpen(true)}
              className="h-10 flex items-center gap-2 px-3 rounded-md bg-zinc-100 dark:bg-zinc-800 text-app-black dark:text-zinc-100 font-bold text-sm hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
              title="Créer un post ou une communauté"
            >
              <IconLibraryPlusFilled className="w-5 h-5" />
              <span className="hidden md:inline">Create</span>
            </button>

            {/* Messages — icône Tabler brand-signal remplie, seule */}
            <button onClick={openChat} className={iconButton} title="Messages">
              <IconBrandSignalFilled className="w-5 h-5" />
              {(unreadMessages ?? 0) > 0 && <span className={badge}>{String(unreadMessages ?? 0)}</span>}
            </button>

            {/* Notifications — icône Tabler bell remplie, ouvre sa page */}
            <button onClick={() => setActiveTab('Notifications')} className={iconButton} title="Notifications">
              <IconBellFilled className="w-5 h-5" />
              {notificationsCount > 0 && <span className={badge}>{notificationsCount > 99 ? '99+' : String(notificationsCount)}</span>}
            </button>
          </>
        )}

        {/* Visiteur : About avec menu à droite, puis Connexion sans icône. */}
        {!isAuthenticated && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab('About')}
              title="About"
              className="h-10 flex items-center gap-2 px-3 sm:px-4 rounded-md bg-zinc-100 dark:bg-zinc-800 text-app-black dark:text-zinc-100 font-bold text-sm hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
            >
              <span>About</span>
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={openAuthModal}
              aria-label="Se connecter"
              title="Se connecter"
              className="h-10 flex items-center px-3 sm:px-4 rounded-md bg-[#e77259] hover:bg-[#cf6349] text-white font-bold text-sm transition-colors cursor-pointer shrink-0"
            >
              Se connecter
            </button>
          </>
        )}

        {/* Profil — avatar avec point en ligne, sans contour */}
        {isAuthenticated && (
          <div ref={profileRef} className="hidden md:block relative shrink-0">
            <button
              onClick={() => setShowProfile(!showProfile)}
              title="Profile menu"
              className="relative cursor-pointer"
            >
              <ProfileAvatar size="xs" src={currentUser.avatar} alt={currentUser.name} glow="none" />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-950" />
            </button>
            <AnimatePresence>{showProfile && <UserProfileDropdown onClose={() => setShowProfile(false)} />}</AnimatePresence>
          </div>
        )}
      </div>
      <CreateChoiceModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onPost={() => { setCreateOpen(false); setActiveTab('Create'); }}
        onCommunity={() => { setCreateOpen(false); setShowCreateTribeModal(true); }}
      />
    </header>
  );
};
