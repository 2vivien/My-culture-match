import React from 'react';
import { navigate } from '@/src/lib/router';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import type { TribeModerator } from '@/src/types/tribu';

interface TribuModsProps {
  bare?: boolean;
  moderators: TribeModerator[];
}

export const TribuMods: React.FC<TribuModsProps> = ({ moderators, bare = false }) => {
  return (
    <div className={bare ? "" : "bg-white dark:bg-zinc-900/60 border border-app-border dark:border-zinc-800 rounded-[20px] p-5 shadow-xs"}>
      <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-app-gray dark:text-zinc-400">Moderators</h3>
      <div className="flex flex-col gap-3.5">
        {moderators.length === 0 && (
          <p className="text-[11px] text-app-gray dark:text-zinc-500 py-2">Aucun modérateur.</p>
        )}
        {moderators.map((mod) => (
          <div key={mod.id || mod.name} className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => navigate('Profil', mod.id)}
              className="flex items-center gap-2 cursor-pointer bg-transparent border-none p-0 text-left"
            >
              <ProfileAvatar src={mod.avatar} alt={mod.name} size="xs" glow="brand" shape="cloud" />
              <span className="font-extrabold text-app-black dark:text-zinc-200 hover:underline">
                u/{mod.name}
              </span>
            </button>
            <span className="text-[10px] text-app-gray dark:text-zinc-500 font-bold uppercase">
              {mod.role === 'owner' ? 'owner' : 'admin'}
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="mt-4 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 px-4 py-2.5 text-xs font-bold text-app-black dark:text-zinc-100 cursor-pointer hover:bg-zinc-200 dark:hover:bg-zinc-700">
        View all moderators
      </button>
    </div>
  );
};
