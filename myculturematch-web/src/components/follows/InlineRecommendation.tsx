import { useMemo } from 'react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { FollowButton } from './FollowButton';
import type { FollowUser } from '@/src/services/followService';
import { navigate } from '@/src/lib/router';

interface InlineRecommendationProps {
  suggestions: FollowUser[];
}

/**
 * Carte de recommandation insérée dans le fil, façon Facebook : une seule
 * personne, choisie au hasard, et uniquement s'il existe des recommandations.
 * La liste est chargée en amont par le feed, en parallèle des publications.
 */
export const InlineRecommendation = ({ suggestions }: InlineRecommendationProps) => {
  const user = useMemo(() => {
    if (suggestions.length === 0) return undefined;
    return suggestions[Math.floor(Math.random() * suggestions.length)];
  }, [suggestions]);

  if (!user) return null;

  const openProfile = () => navigate('Profil', user.id);

  return (
    <div className="px-4 py-4">
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-black text-app-black dark:text-zinc-100">Recommandé pour vous</h3>
          <button
            type="button"
            onClick={() => navigate('Follows')}
            className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white cursor-pointer"
          >
            Tout voir
          </button>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={openProfile} className="shrink-0 cursor-pointer">
            <ProfileAvatar src={user.avatar} alt={user.name} size="md" glow="brand" shape="cloud" />
          </button>
          <div className="min-w-0 flex-1">
            <button type="button" onClick={openProfile} className="block max-w-full truncate text-sm font-bold text-app-black dark:text-zinc-100 cursor-pointer">
              {user.username}
            </button>
            <p className="mt-0.5 truncate text-[11px] text-app-gray">{user.reason || 'Nouveau sur l’app'}</p>
          </div>
          <FollowButton targetId={user.id} status="NONE" isPrivate={user.isPrivate} size="sm" />
        </div>
      </div>
    </div>
  );
};
