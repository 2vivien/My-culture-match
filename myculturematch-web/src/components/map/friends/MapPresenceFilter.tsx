import type { FC } from 'react';
import type { MapPresenceFilterMode } from './useMapFriends';

interface Props {
  value: MapPresenceFilterMode;
  onChange: (value: MapPresenceFilterMode) => void;
  allCount: number;
  friendsCount: number;
}

/** Filtre croisé des présences : tout le monde visible, ou seulement les amis mutuels. */
export const MapPresenceFilter: FC<Props> = ({ value, onChange, allCount, friendsCount }) => {
  const options: Array<{ mode: MapPresenceFilterMode; label: string; count: number }> = [
    { mode: 'all', label: 'Tous', count: allCount },
    { mode: 'friends', label: 'Amis', count: friendsCount },
  ];
  return (
    <div role="radiogroup" aria-label="Filtrer les présences" className="mt-3 flex gap-2">
      {options.map((option) => {
        const selected = value === option.mode;
        return (
          <button
            key={option.mode}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.mode)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-black transition-colors ${
              selected
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-black'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {option.label}
            {option.count > 0 && <span className="ml-1.5 opacity-70">{option.count}</span>}
          </button>
        );
      })}
    </div>
  );
};
