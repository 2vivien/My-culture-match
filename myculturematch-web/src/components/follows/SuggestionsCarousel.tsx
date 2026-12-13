import { X } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { FollowButton } from './FollowButton';
import { useFollowActions, useFollowSuggestions } from '@/src/hooks/useFollows';
import { navigate } from '@/src/lib/router';

/** Carrousel horizontal « Suggestions pour vous » dans le fil d'actualité. */
export const SuggestionsCarousel = () => {
  const { data, isLoading } = useFollowSuggestions();
  const { dismiss } = useFollowActions();
  const suggestions = data?.suggestions ?? [];
  if (isLoading || suggestions.length === 0) return null;

  return (
    <section className="mb-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-black text-app-black dark:text-zinc-100">Suggestions pour vous</h2>
        <button
          type="button"
          onClick={() => navigate('Follows')}
          className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white cursor-pointer"
        >
          Tout voir
        </button>
      </div>
      <div className="hide-scrollbar flex gap-3 overflow-x-auto pb-1">
        {suggestions.map((user) => (
          <article key={user.id} className="relative w-[168px] shrink-0 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-center">
            <button
              type="button"
              onClick={() => dismiss(user.id)}
              title="Masquer cette suggestion"
              className="absolute right-1.5 top-1.5 z-10 rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => navigate('Profil', user.id)} className="mx-auto block cursor-pointer">
              <ProfileAvatar src={user.avatar ?? undefined} alt={user.name} size="lg" glow="none" />
            </button>
            <button type="button" onClick={() => navigate('Profil', user.id)} className="mt-2 block w-full truncate text-sm font-bold text-app-black dark:text-zinc-100 cursor-pointer">
              {user.username}
            </button>
            <p className="mt-0.5 line-clamp-2 h-8 text-[11px] text-zinc-500">{user.reason}</p>
            <FollowButton targetId={user.id} status="NONE" isPrivate={user.isPrivate} size="sm" className="mt-2 w-full" />
          </article>
        ))}
      </div>
    </section>
  );
};
