import type { FC } from 'react';
import type { LocationCheckin } from '@/src/services/locationCheckinsService';
import { MapPersonCard } from './MapPersonCard';

interface Props {
  checkin: LocationCheckin;
  isFriend: boolean;
  x: number;
  y: number;
  placement: 'top' | 'bottom';
  onOpen: () => void;
  onClose: () => void;
  onEnter: () => void;
  onLeave: () => void;
}

/**
 * Bulle de discussion desktop au survol d'un marqueur (jamais sur mobile) :
 * carte arrondie avec petite pointe vers le marqueur, contenu strictement
 * celui de MapPersonCard (fiche façon profil public). Entrer dans la bulle
 * la garde ouverte ; un clic hors Suivre/Fermer ouvre le profil public.
 */
export const MapPersonBubble: FC<Props> = ({ checkin, isFriend, x, y, placement, onOpen, onClose, onEnter, onLeave }) => {
  const onTop = placement === 'top';
  const triangle = 'mx-auto h-3 w-3 rotate-45 border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950';
  return (
    <div
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className={`pointer-events-auto absolute z-40 w-[min(320px,calc(100vw-2rem))] ${onTop ? 'pb-3' : 'pt-3'}`}
      style={{ left: x, top: y, transform: onTop ? 'translate(-50%, -100%)' : 'translate(-50%, 34px)' }}
    >
      {!onTop && <div aria-hidden="true" className={`relative z-10 -mb-[7px] border-l border-t ${triangle}`} />}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        <MapPersonCard checkin={checkin} isFriend={isFriend} onOpen={onOpen} onClose={onClose} />
      </div>
      {onTop && <div aria-hidden="true" className={`-mt-[7px] border-b border-r ${triangle}`} />}
    </div>
  );
};
