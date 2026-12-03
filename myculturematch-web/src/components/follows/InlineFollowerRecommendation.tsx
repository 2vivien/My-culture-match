import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ProfileAvatar, resolveCountryFlag } from '@/src/components/ui/ProfileAvatar';
import { FollowButton } from './FollowButton';
import type { FollowUser } from '@/src/services/followService';
import { navigate } from '@/src/lib/router';
import { flagCode } from '@/src/pages/LoveRequestsPage';

interface Props {
  suggestions: FollowUser[];
}

/** Ancien design des recommandations en carte, pour les personnes à suivre. */
export const InlineFollowerRecommendation = ({ suggestions }: Props) => {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const picked = useMemo(() => {
    const pool = suggestions.filter((u) => !dismissed.includes(u.id));
    return [...pool].sort(() => Math.random() - 0.5).slice(0, 4);
  }, [suggestions, dismissed]);

  if (picked.length === 0) return null;

  return (
    <div className="px-4 py-4">
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-black text-app-black dark:text-zinc-100">Recommandé pour vous</h3>
          <button
            type="button"
            onClick={() => navigate('Friends')}
            className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white cursor-pointer"
          >
            Tout voir
          </button>
        </div>
        <div className="hide-scrollbar flex gap-3 overflow-x-auto pb-1">
          {picked.map((user) => (
            <article key={user.id} className="relative w-[168px] shrink-0 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-center">
              <button
                type="button"
                onClick={() => setDismissed((prev) => [...prev, user.id])}
                title="Masquer cette suggestion"
                className="absolute right-1.5 top-1.5 z-10 rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => navigate('Profil', user.id)} className="mx-auto block cursor-pointer">
                <ProfileAvatar src={user.avatar} alt={user.name} size="lg" glow="none" countryCode={flagCode(user.country) ?? undefined} countryFlag={resolveCountryFlag(user.country)} />
              </button>
              <button type="button" onClick={() => navigate('Profil', user.id)} className="mt-2 block w-full truncate text-sm font-bold text-app-black dark:text-zinc-100 cursor-pointer">
                {user.username}
              </button>
              <p className="mt-0.5 line-clamp-2 h-8 text-[11px] text-zinc-500">{user.reason || 'Nouveau sur l’app'}</p>
              <FollowButton targetId={user.id} status="NONE" isPrivate={user.isPrivate} size="sm" className="mt-2 w-full" />
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
