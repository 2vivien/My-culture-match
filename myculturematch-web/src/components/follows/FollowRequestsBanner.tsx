import { ChevronRight } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';

interface FollowRequestsBannerProps {
  count: number;
  avatars: string[];
  onPress: () => void;
}

/** Bannière en tête de l'onglet Notifications : 2 avatars empilés + pastille rouge. */
export const FollowRequestsBanner = ({ count, avatars, onPress }: FollowRequestsBannerProps) => {
  if (count === 0) return null;

  return (
    <button
      type="button"
      onClick={onPress}
      className="mb-5 flex w-full items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer"
    >
      <div className="relative h-11 w-12 shrink-0">
        {avatars[0] ? (
          <div className="absolute left-0 top-0"><ProfileAvatar src={avatars[0]} alt="Demande d’abonnement" size="xs" glow="none" /></div>
        ) : null}
        {avatars[1] ? (
          <div className="absolute bottom-0 right-1 rounded-full ring-2 ring-white dark:ring-zinc-950">
            <ProfileAvatar src={avatars[1]} alt="Demande d’abonnement" size="xs" glow="none" />
          </div>
        ) : null}
        <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-black leading-[18px] text-white">
          {count > 99 ? '99+' : count}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-app-black dark:text-zinc-100">Demandes d’abonnement</p>
        <p className="truncate text-xs text-zinc-500">Approuver ou ignorer les demandes</p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" />
    </button>
  );
};
