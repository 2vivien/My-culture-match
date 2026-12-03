import React from 'react';
import type { TribeInfo } from '@/src/hooks/useTribu';

interface TribuAboutProps {
  bare?: boolean;
  tribeInfo?: TribeInfo | null;
  postsCount?: number;
  weeklyVisitors?: number;
}

export const TribuAbout: React.FC<TribuAboutProps> = ({ tribeInfo, postsCount = 0, weeklyVisitors = 0, bare = false }) => {
  const displayName = tribeInfo?.name ?? 'Communauté';
  const createdDate = tribeInfo?.createdAt
    ? new Date(tribeInfo.createdAt).toLocaleDateString('fr-FR', { year: 'numeric', month: 'short', day: 'numeric' })
    : null;

  return (
    <div className={bare ? "" : "bg-white dark:bg-zinc-900/60 border border-app-border dark:border-zinc-800 rounded-[20px] p-5 shadow-xs"}>
      <h3 className="text-xs font-black uppercase tracking-wider text-app-gray dark:text-zinc-400">
        À propos de {displayName}
      </h3>
      <p className="text-xs text-app-gray dark:text-zinc-400 leading-relaxed mt-2.5">
        {tribeInfo?.description ||
          `Communauté culturelle : partagez vos traditions, vos langues et vos célébrations avec les membres de ${displayName}.`}
      </p>

      {/* Created info */}
      <div className="mt-4 pt-3 border-t border-app-border/70 dark:border-zinc-800 text-[11px] text-app-gray dark:text-zinc-400 font-bold flex justify-between">
        <span>{createdDate ? `Créée le ${createdDate}` : 'Communauté'}</span>
        <span>{tribeInfo?.visibility === 'private' ? 'Privé Accès' : 'Public Accès'}</span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 mt-5 pt-3 border-t border-app-border/70 dark:border-zinc-800">
        <div>
          <span className="font-black text-base text-app-black dark:text-zinc-100">{weeklyVisitors >= 1000 ? `${Math.round(weeklyVisitors / 1000)}K` : weeklyVisitors}</span>
          <p className="text-[10px] text-app-gray dark:text-zinc-500 font-bold uppercase mt-0.5">Weekly visitors</p>
        </div>
        <div>
          <span className="font-black text-base text-app-black dark:text-zinc-100">{postsCount}</span>
          <p className="text-[10px] text-app-gray dark:text-zinc-500 font-bold uppercase mt-0.5">Posts</p>
        </div>
      </div>
    </div>
  );
};
