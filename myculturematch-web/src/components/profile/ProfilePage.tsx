import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, MessageCircle, Bookmark, UserRound } from 'lucide-react';
import { useProfile } from '@/src/hooks/useProfile';
import { useUIStore } from '@/src/stores/useUIStore';
import { useUserPosts } from '@/src/hooks/useUserPosts';
import { chatService } from '@/src/services/chat.service';
import { ProfileHeader } from './ProfileHeader';
import { ProfileTabs, type ProfileTabItem } from './ProfileTabs';
import { ProfileCompletionPanel } from './ProfileCompletionPanel';
import { ProfileSidePanel } from './ProfileSidePanel';
import { AboutTab } from './tabs/AboutTab';
import { PostsTab } from './tabs/PostsTab';
import { CommentsTab } from './tabs/CommentsTab';
import { SavesTab } from './tabs/SavesTab';

export const ProfilePage: React.FC = () => {
  const { openChatWith } = useUIStore();
  const [messageError, setMessageError] = useState<string | null>(null);

  const openConversationWith = async () => {
    if (user.id === currentUser.id) return;
    setMessageError(null);
    try {
      const conversation = await chatService.ensureConversationWith(user.id);
      openChatWith(conversation.id);
    } catch (err) {
      setMessageError(err instanceof Error ? err.message : 'Conversation impossible.');
    }
  };
  // Le panneau est présent à l'entrée sur son propre profil ; le hamburger le ferme/réouvre.
  // Le panneau n'est ouvert par défaut que là où sa largeur peut être réservée.
  const [panelOpen, setPanelOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 1024,
  );
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onChange = () => { if (!desktop.matches) setPanelOpen(false); };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, []);
  const [panelEditing, setPanelEditing] = useState(false);
  const {
    user,
    currentUser,
    activeTab,
    setActiveTab,
    followStatus,
    isFollowingMe,
    isPrivateProfile,
    getCountryCode,
    getCityAndCountry,
    isOwnProfile,
    refetchUser,
    isUserLoading,
  } = useProfile();

  // Un onglet interdit sur le profil consulté (Saved) ne doit jamais rester actif.
  useEffect(() => {
    if (activeTab === 'Saved' && !isOwnProfile) setActiveTab('Posts');
  }, [user.id, isOwnProfile, activeTab, setActiveTab]);
  // `useFeed` exclut les posts de l'auteur : l'onglet Posts doit charger ses publications.
  const {
    posts,
    isLoading: isPostsLoading,
    isError: isPostsError,
    error: postsError,
    refetch: refetchPosts,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useUserPosts(user.id);

  // Saved est privé : on ne l'affiche que sur son propre profil.
  const profileTabs: ProfileTabItem[] = [
    { id: 'About', icon: UserRound, label: 'About' },
    { id: 'Posts', icon: FileText, label: 'Posts' },
    { id: 'Comments', icon: MessageCircle, label: 'Comments' },
    ...(isOwnProfile ? [{ id: 'Saved' as const, icon: Bookmark, label: 'Saved' }] : []),
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.3 }}
      className={`flex-1 flex flex-col h-full overflow-y-auto hide-scrollbar max-w-[1000px] mx-auto w-full gap-4 pb-20 transition-[padding] duration-300 ${panelOpen ? 'lg:pr-[400px]' : ''}`}
    >
      {isUserLoading && (
        <div className="flex flex-1 items-center justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-[#e77259]" />
        </div>
      )}

      {!isUserLoading && (<>
      <ProfileHeader
        user={user}
        followStatus={followStatus}
        isFollowingMe={isFollowingMe}
        isPrivateProfile={isPrivateProfile}
        onSendMessage={() => void openConversationWith()}
        onTogglePanel={() => setPanelOpen((v) => !v)}
        onEdit={() => { setPanelOpen(true); setPanelEditing(true); }}
        getCountryCode={getCountryCode}
      />

      {isOwnProfile && <ProfileCompletionPanel user={user} onSaved={() => void refetchUser()} />}

      {messageError && <p role="alert" className="mx-auto mb-3 max-w-2xl text-xs font-bold text-red-500">{messageError}</p>}

      <ProfileTabs tabs={profileTabs} activeTab={activeTab} setActiveTab={setActiveTab} />

      <div className="w-full">
        <AnimatePresence mode="wait">
          {activeTab === 'About' && <AboutTab key="about" user={user} getCityAndCountry={getCityAndCountry} />}
          {activeTab === 'Posts' && (
            <PostsTab
              key="posts"
              user={user}
              posts={posts}
              isLoading={isPostsLoading}
              isError={isPostsError}
              error={postsError}
              onRetry={() => void refetchPosts()}
              hasMore={hasNextPage}
              isFetchingMore={isFetchingNextPage}
              onLoadMore={() => void fetchNextPage()}
            />
          )}
          {activeTab === 'Comments' && (
            <CommentsTab
              key="comments"
              user={user}
              isPostsLoading={isPostsLoading}
              isPostsError={isPostsError}
              postsError={postsError}
              onRetryPosts={() => void refetchPosts()}
            />
          )}
          {activeTab === 'Saved' && isOwnProfile && <SavesTab key="saved" />}
        </AnimatePresence>
      </div>
      {/* Remontage à chaque changement de profil : aucun état d'un autre membre ne peut rester sur le sien. */}
      <ProfileSidePanel
        key={user.id}
        open={panelOpen}
        onToggle={() => setPanelOpen((v) => !v)}
        initialEditing={panelEditing}
        user={user}
        isOwn={isOwnProfile}
        onEditHandled={() => setPanelEditing(false)}
        onUpdated={() => void refetchUser()}
      />
      </>)}

    </motion.div>
  );
};
