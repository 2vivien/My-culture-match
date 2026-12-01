import { useState } from 'react';
import { Home, Landmark, ChevronDown, MapPin, Settings, ShieldCheck, UserRoundPlus } from 'lucide-react';
import { IconFriends, IconId, IconCompass } from '@tabler/icons-react';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { useFollowRequests } from '@/src/hooks/useFollows';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/src/lib/utils';
import { motion } from 'framer-motion';
import { SandboxIcon } from '@/src/components/ui/SandboxIcon';
import { LoveIcon } from '@/src/components/ui/LoveIcon';

/** Icône Tabler "cloud-heart" (ti-cloud-heart, unicode f853) pour Love. */
const CloudHeartIcon = (props: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M10 18.004h-3.343c-2.572 -.004 -4.657 -2.011 -4.657 -4.487c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99" />
    <path d="M18 22l3.35 -3.284a2.143 2.143 0 0 0 .005 -3.071a2.242 2.242 0 0 0 -3.129 -.006l-.224 .22l-.223 -.22a2.242 2.242 0 0 0 -3.128 -.006a2.143 2.143 0 0 0 -.006 3.071l3.355 3.296" />
  </svg>
);

/** Icône Profil Tabler "id" (ti-id) — exportée pour le menu profil. */
export const ProfileIcon = (props: any) => <IconId {...props} />;


/** Tribu possédée/adhésion renvoyée par GET /api/tribes/mine. */
const iconMap: Record<string, any> = {
  Home, Love: LoveIcon, Explore: IconCompass, Tribu: Landmark, Profil: ProfileIcon, Sandbox: SandboxIcon,
  Friends: IconFriends, Maps: MapPin, Admin: ShieldCheck, Settings, Follows: UserRoundPlus,
};

const navItems = [
  { name: 'Home', label: 'Home', icon: 'Home' },
  { name: 'Explore', label: 'Explore', icon: 'Explore' },
  { name: 'Love', label: 'Love', icon: 'Love' },
  { name: 'Follows', label: 'Friends', icon: 'Follows' },
  { name: 'Maps', label: 'Maps', icon: 'Maps' },
  { name: 'Tribu', label: 'Communauté', icon: 'Tribu' },
  { name: 'Settings', label: 'Paramètres', icon: 'Settings' },
];

const adminItem = { name: 'Admin', icon: 'Admin' };

const isAdminRole = (role?: string) => role === 'admin' || role === 'superadmin';

export const SidebarNav = () => {
  const { data: requestsData } = useFollowRequests();
  const friendBadge = requestsData?.count ?? requestsData?.requests.length ?? 0;
  const { activeTab, setActiveTab, isSidebarOpen, toggleSidebar, isSidebarCollapsed, openChat } = useUIStore();
  const { setSelectedProfileUserId, setFeedSort, currentUser, isAuthenticated } = useAppStore();
  const queryClient = useQueryClient();
  const isCollapsed = isSidebarCollapsed;
  const [isCommunityOpen, setIsCommunityOpen] = useState(true);

  const showAdmin = isAdminRole(currentUser.role);

  const handleNav = (name: string) => {
    if (name === 'Tribu') return; // Do nothing for main Tribu click
    if (name === 'Messages') {
      openChat();
      return;
    }
    setActiveTab(name);
    if (name === 'Popular') {
      setFeedSort('Popular');
    } else if (name === 'New') {
      setFeedSort('New');
    } else if (name === 'Home') {
      setFeedSort('Best');
    }

    if (name === 'Profil') {
      // "My Profile" : l'icône Profile de la sidebar ouvre toujours
      // SON propre profil (jamais le profil d'un autre utilisateur).
      setSelectedProfileUserId('user-current');
    }
    if (window.innerWidth < 768 && isSidebarOpen) {
      toggleSidebar();
    }
  };

  return (
    <>
    <nav className="flex flex-col gap-1.5 select-none w-full">
      {navItems.map((item) => {
        const IconComponent = iconMap[item.icon] || Home;
        const isActive = activeTab === item.name;
        const isCommunity = item.name === 'Tribu';

        return (
          <div key={item.name} className="flex flex-col w-full gap-1">
            {/* « Créer une communauté » juste après Love, avant la rubrique Communauté. */}
            {isCommunity && (
              <>
                {/* Trait de séparation avant Communauté. */}
                <div className="h-px bg-app-border dark:bg-zinc-800 mx-4 my-1.5" />
              </>
            )}

            <button
              onClick={() => isCommunity ? setIsCommunityOpen((open) => !open) : handleNav(item.name)}
              title={item.label}
              className={cn(
                'relative flex items-center rounded-2xl transition-all cursor-pointer group w-full',
                isCollapsed ? 'justify-center p-3 w-12 mx-auto' : 'gap-4 px-4 py-3 text-left font-medium text-sm',
                isActive ? 'text-app-black dark:text-white bg-zinc-100 dark:bg-zinc-800/60 shadow-none' : 'text-app-gray hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-app-black dark:hover:text-white'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="active-nav"
                  className="absolute inset-0 bg-zinc-100 dark:bg-zinc-800/60 rounded-2xl -z-10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              {(!isCommunity || isCollapsed) && (
                <div className="relative">
                  <IconComponent className={cn('w-6 h-6 transition-transform shrink-0', isActive ? 'scale-100' : 'group-hover:scale-110')} />
                </div>
              )}
              {!isCollapsed && <span className="text-base font-semibold flex-1 text-left">{item.label}</span>}
              {item.name === 'Follows' && friendBadge > 0 && (
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black leading-[18px] text-white">
                  {friendBadge > 99 ? '99+' : friendBadge}
                </span>
              )}
              {isCommunity && !isCollapsed && (
                <ChevronDown
                  className={cn('w-4 h-4 shrink-0 text-app-gray transition-transform duration-200', !isCommunityOpen && '-rotate-90')}
                  aria-hidden="true"
                />
              )}
            </button>

            {isCommunity && !isCollapsed && isCommunityOpen && (
              <div className="pl-9 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('CommunitiesManage');
                    if (window.innerWidth < 768 && isSidebarOpen) toggleSidebar();
                  }}
                  title="Communauté manager"
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-bold text-app-gray hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-app-black dark:hover:text-white cursor-pointer bg-transparent border-none"
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  Communauté manager
                </button>
              </div>
            )}
          </div>
        );
      })}
      {/* Admin nav item — only visible for admins */}
      {showAdmin && (() => {
        const AdminIcon = iconMap[adminItem.icon] || ShieldCheck;
        const isActive = activeTab === adminItem.name;
        return (
          <div className="mt-2 pt-2 border-t border-app-border/40 dark:border-zinc-800">
            <button
              onClick={() => handleNav(adminItem.name)}
              title={adminItem.name}
              className={cn(
                'relative flex items-center rounded-2xl transition-all cursor-pointer group w-full',
                isCollapsed ? 'justify-center p-3 w-12 mx-auto' : 'gap-4 px-4 py-3 text-left font-medium text-sm',
                isActive ? 'text-app-black dark:text-white bg-zinc-100 dark:bg-zinc-800/60 shadow-none' : 'text-app-gray hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-app-black dark:hover:text-white'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="active-nav-admin"
                  className="absolute inset-0 bg-zinc-100 dark:bg-zinc-800/60 rounded-2xl -z-10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <AdminIcon className={cn('w-6 h-6 transition-transform shrink-0', isActive ? 'scale-100' : 'group-hover:scale-110')} />
              {!isCollapsed && <span className="text-base font-semibold">{adminItem.name}</span>}
            </button>
          </div>
        );
      })()}
    </nav>

    </>
  );
};
