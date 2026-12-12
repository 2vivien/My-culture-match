import type { FC } from 'react';
import { checkinRemainingLabel } from '@/src/lib/checkinDraft';
import type { LocationCheckin } from '@/src/services/locationCheckinsService';
import { initials } from '../mapMarkers';

interface Props {
  checkin: LocationCheckin;
  isSelf: boolean;
  isFriend: boolean;
  onSelect: (checkin: LocationCheckin) => void;
}

/** Ligne de présence façon Instagram : avatar, nom, mot du check-in, badge Ami si mutuel. */
export const MapPersonRow: FC<Props> = ({ checkin, isSelf, isFriend, onSelect }) => (
  <button
    type="button"
    onClick={() => onSelect(checkin)}
    className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer"
  >
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-zinc-100 text-[11px] font-black text-zinc-900 dark:bg-zinc-800 dark:text-white">
      {checkin.avatar ? (
        <img src={checkin.avatar} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="text-[11px] font-black">{initials(checkin.name)}</span>
      )}
    </span>
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-2">
        <span className="min-w-0 truncate text-sm font-bold text-app-black dark:text-white">
          {checkin.name}
          {isSelf ? ' · toi' : ''}
        </span>
        {isFriend && !isSelf && (
          <span className="shrink-0 rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[10px] font-black text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
            Ami
          </span>
        )}
      </span>
      <span className="block truncate text-xs text-zinc-500">
        {checkin.note?.trim() ? checkin.note : 'Présence publiée'} · {checkinRemainingLabel(checkin.expiresAt)}
      </span>
    </span>
  </button>
);
