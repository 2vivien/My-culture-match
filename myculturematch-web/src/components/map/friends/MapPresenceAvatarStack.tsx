import React from 'react';
import { MapAvatar } from './MapAvatar';
import type { LocationCheckin } from '@/src/services/locationCheckinsService';

interface MapPresenceAvatarStackProps { checkins: LocationCheckin[]; onOpen: () => void }

/** Pilule des présences en bas de carte : ouvre le tiroir des amis. */
export const MapPresenceAvatarStack: React.FC<MapPresenceAvatarStackProps> = ({ checkins, onOpen }) => (
  <button type="button" onClick={onOpen} aria-label="Voir les présences" title="Voir les présences" className="absolute bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center rounded-full bg-zinc-950 px-3 py-2 shadow-xl dark:bg-white">
    {checkins.slice(0, 5).map((c, i) => <span key={c.userId} className={i === 0 ? '' : '-ml-2'}><MapAvatar name={c.name} avatar={c.avatar} className="h-8 w-8 ring-2 ring-zinc-950 dark:ring-white" /></span>)}
  </button>
);
