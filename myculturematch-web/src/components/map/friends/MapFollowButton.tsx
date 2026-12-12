import { useState, type FC } from 'react';
import { useFollowActions, useFollowState } from '@/src/hooks/useFollows';

interface Props {
  targetId: string;
  name: string;
  className?: string;
}

/** Suivre / Demandé / Suivi façon Instagram : un clic suit, un clic annule ou cesse le suivi. */
export const MapFollowButton: FC<Props> = ({ targetId, name, className = '' }) => {
  const state = useFollowState(targetId);
  const actions = useFollowActions();
  const status = state.data?.status ?? 'NONE';
  const label = status === 'ACCEPTED' ? 'Suivi' : status === 'PENDING' ? 'Demandé' : 'Suivre';
  const ariaLabel =
    status === 'ACCEPTED'
      ? `Ne plus suivre ${name}`
      : status === 'PENDING'
        ? `Annuler la demande envoyée à ${name}`
        : `Suivre ${name}`;
  const primary = status === 'NONE';
  const colors = primary
    ? 'bg-[#0095F6] text-white hover:bg-[#1877F2]'
    : 'bg-zinc-200/80 text-zinc-900 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700';
  const [pending, setPending] = useState(false);
  const onClick = async () => {
    if (pending) return;
    setPending(true);
    try {
      if (status === 'NONE') await actions.followAsync(targetId, state.data?.isPrivate ?? false);
      else await actions.unfollowAsync(targetId);
    } catch {
      // Repli optimiste géré par les hooks : le statut relu fait foi.
    } finally {
      setPending(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={state.isLoading || pending}
      aria-label={ariaLabel}
      className={`rounded-2xl px-5 py-3.5 text-sm font-black transition-colors disabled:opacity-50 ${colors} ${className}`}
    >
      {label}
    </button>
  );
};
