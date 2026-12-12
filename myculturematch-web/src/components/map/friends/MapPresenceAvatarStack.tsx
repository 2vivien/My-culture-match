import type { FC } from 'react';
import type { LocationCheckin } from '@/src/services/locationCheckinsService';
import { MapAvatar } from './MapAvatar';

interface Props {
  checkins: LocationCheckin[];
  onOpen: () => void;
}

/** Pile des photos des présences affichées : rouvre la feuille au clic. */
export const MapPresenceAvatarStack: FC<Props> = ({ checkins, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    aria-label="Voir les présences"
    className="absolute bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center rounded-full bg-zinc-950 px-3 py-2 shadow-xl dark:bg-white"
  >
    <span className="flex items-center">
      {checkins.slice(0, 5).map((c, i) => (
        <MapAvatar
          key={`${c.userId}:${c.updatedAt}`}
          name={c.name}
          avatar={c.avatar}
          className={`h-9 w-9 text-[10px] ring-2 ring-zinc-950 dark:ring-white ${i > 0 ? '-ml-2' : ''}`}
        />
      ))}
    </span>
  </button>
);
