import { useState } from 'react';
import { Home, ChevronDown, MapPin, Settings, ShieldCheck, UserRoundPlus, Shapes } from 'lucide-react';
import { IconFriends, IconId, IconCompass } from '@tabler/icons-react';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { useFollowRequests } from '@/src/hooks/useFollows';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/src/lib/utils';
import { motion } from 'framer-motion';
import { SandboxIcon } from '@/src/components/ui/SandboxIcon';
import { LoveIcon } from '@/src/components/ui/LoveIcon';
import { loveService } from '@/src/services/loveService';
import { LOVE_SAMPLE_REQUEST_COUNT } from '@/src/pages/LoveRequestsPage';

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
  Home, Love: LoveIcon, Explore: IconCompass, CommunitiesManage: Shapes, Profil: ProfileIcon, Sandbox: SandboxIcon,
  Friends: IconFriends, Maps: MapPin, Admin: ShieldCheck, Settings, Follows: UserRoundPlus,
};

const navItems = [
  { name: 'Home', label: 'Home', icon: 'Home' },
  { name: 'Explore', label: 'Explore', icon: 'Explore' },
  { name: 'Love', label: 'Love', icon: 'Love' },
  { name: 'Follows', label: 'Follows', icon: 'Follows' },
  { name: 'Maps', label: 'Maps', icon: 'Maps' },
  { name: 'CommunitiesManage', label: 'Manage communauté', icon: 'CommunitiesManage' },
];

const adminItem = { name: 'Admin', icon: 'Admin' };

const isAdminRole = (role?: string) => role === 'admin' || role === 'superadmin';

export const SidebarNav = () => {
  const { data: requestsData } = useFollowRequests();
  const followBadge = requestsData?.count ?? requestsData?.requests.length ?? 0;
  const { activeTab, setActiveTab, isSidebarOpen, toggleSidebar, isSidebarCollapsed, openChat } = useUIStore();
  const { setSelectedProfileUserId, setFeedSort, currentUser, isAuthenticated } = useAppStore();
  const { data: loveRequests = [] } = useQuery({
    queryKey: ['love', 'requests'],
    queryFn: loveService.getRequests,
    enabled: isAuthenticated,
    staleTime: 30_000,
    retry: false,
  });
  const loveBadge = loveRequests.length + LOVE_SAMPLE_REQUEST_COUNT;
  const queryClient = useQueryClient();
  const isCollapsed = isSidebarCollapsed;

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
    <nav className="flex flex-col gap-1.5 w-full">
      {navItems.map((item) => {
        const IconComponent = iconMap[item.icon] || Home;
        const isActive = activeTab === item.name;

        return (
          <div key={item.name} className="flex flex-col w-full gap-1">
            <button
              onClick={() => handleNav(item.name)}
              title={item.label}
              className={cn(
                'relative flex items-center rounded-2xl transition-all cursor-pointer group w-full',
                isCollapsed ? 'justify-center p-3 w-12 mx-auto' : 'gap-4 px-4 py-3 text-left font-medium text-sm',
                isActive ? 'text-app-black dark:text-white bg-zinc-100 dark:bg-zinc-800/60 shadow-none' : 'text-zinc-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-black dark:hover:text-white'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="active-nav"
                  className="absolute inset-0 bg-zinc-100 dark:bg-zinc-800/60 rounded-2xl -z-10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <div className="relative">
                <IconComponent className={cn('w-6 h-6 transition-transform shrink-0', isActive ? 'scale-100' : 'group-hover:scale-110')} />
              </div>
              {!isCollapsed && <span className="text-base font-semibold flex-1 text-left">{item.label}</span>}
              {item.name === 'Follows' && followBadge > 0 && (
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black leading-[18px] text-white">
                  {followBadge > 99 ? '99+' : followBadge}
                </span>
              )}
              {item.name === 'Love' && loveBadge > 0 && (
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black leading-[18px] text-white">
                  {loveBadge > 99 ? '99+' : loveBadge}
                </span>
              )}
            </button>

            {item.name === 'CommunitiesManage' && !isCollapsed && (
              <div className="mt-2">
                <div className="mb-2 flex items-center justify-between px-4 text-[11px] font-black uppercase tracking-wider text-zinc-500">
                  Games on MyCultureMatch
                  <ChevronDown className="h-4 w-4" />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('FlagWars')}
                  className="mx-2 flex w-[calc(100%-16px)] items-center gap-3 rounded-2xl bg-[#dceef5] px-3 py-3 text-left dark:bg-[#1d3540] cursor-pointer hover:bg-[#cfe6f0] dark:hover:bg-[#24424f] transition-colors border-none"
                >
                  <img src="/flagwar.jpg" alt="Flag Wars" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-zinc-900 dark:text-white">Flag Wars</span>
                    <span className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">Capturez les drapeaux !</span>
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">Prototype · simulation locale</span>
                  </span>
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
                isActive ? 'text-app-black dark:text-white bg-zinc-100 dark:bg-zinc-800/60 shadow-none' : 'text-zinc-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-black dark:hover:text-white'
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
