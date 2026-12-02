import React from 'react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { useAppStore } from '@/src/stores/useAppStore';

/** Section « USER FLAIR » du panneau droit, comme sur la maquette. */
export const TribuUserFlair: React.FC = () => {
  const { currentUser } = useAppStore();
  return (
    <div className="bg-white dark:bg-zinc-900/60 border border-app-border dark:border-zinc-800 rounded-[20px] p-5 shadow-xs">
      <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-app-gray dark:text-zinc-400">User flair</h3>
      <div className="flex items-center gap-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2.5">
        <ProfileAvatar src={currentUser.avatar} alt={currentUser.name} size="sm" glow="brand" shape="cloud" />
        <span className="min-w-0 truncate text-sm font-bold text-app-black dark:text-zinc-100">
          {currentUser.username || currentUser.name}
        </span>
      </div>
    </div>
  );
};
