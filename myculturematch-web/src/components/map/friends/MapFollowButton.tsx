import { useState, type FC } from 'react';
import { useFollowActions, useFollowState } from '@/src/hooks/useFollows';
import { MapFollowButtonView } from './MapFollowButtonView';
import { isDevMockUserId } from './useMapFriends';

interface Props {
  targetId: string;
  name: string;
  className?: string;
}

/** Suivre / Demandé / Suivi façon Instagram : un clic suit, un clic annule ou cesse le suivi. */
export const MapFollowButton: FC<Props> = ({ targetId, name, className = '' }) => {
  const isMock = isDevMockUserId(targetId);
  const state = useFollowState(isMock ? null : targetId);
  const actions = useFollowActions();
  const [pending, setPending] = useState(false);
  if (isMock) return <MapFollowButtonView label="Suivi" ariaLabel={`Suivi ${name}`} disabled className={className} />;
  const status = state.data?.status ?? 'NONE';
  const label = status === 'ACCEPTED' ? 'Suivi' : status === 'PENDING' ? 'Demandé' : 'Suivre';
  const ariaLabel =
    status === 'ACCEPTED'
      ? `Ne plus suivre ${name}`
      : status === 'PENDING'
        ? `Annuler la demande envoyée à ${name}`
        : `Suivre ${name}`;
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
    <MapFollowButtonView
      label={label}
      ariaLabel={ariaLabel}
      disabled={state.isLoading || pending}
      primary={status === 'NONE'}
      className={className}
      onClick={() => void onClick()}
    />
  );
};
