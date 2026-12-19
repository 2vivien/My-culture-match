import type { FC } from 'react';
import { X } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { checkinRemainingLabel } from '@/src/lib/checkinDraft';
import type { LocationCheckin } from '@/src/services/locationCheckinsService';
import { MapFollowButton } from './MapFollowButton';

interface Props {
  checkin: LocationCheckin;
  isFriend: boolean;
  onOpen: () => void;
  onClose: () => void;
}

/**
 * Fiche personne de la carte aux couleurs du profil public (ProfileHeader) :
 * titre du compte en tête avec l'action de suivi à droite, grand avatar,
 * nom en gras, mot de présence et ligne discrète d'expiration. Aucune rangée
 * de boutons en bas : tout clic hors suivi/fermeture ouvre le vrai profil.
 */
export const MapPersonCard: FC<Props> = ({ checkin, isFriend, onOpen, onClose }) => (
  <div onClick={onOpen} className="cursor-pointer">
    <div className="flex items-center justify-between gap-3">
      <h2 className="min-w-0 truncate text-lg font-black text-app-black dark:text-zinc-100">@{checkin.username}</h2>
      <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <MapFollowButton targetId={checkin.userId} name={checkin.name} />
        <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900 cursor-pointer"><X className="h-4 w-4" /></button>
      </div>
    </div>
    <button type="button" onClick={onOpen} aria-label={`Ouvrir le profil de ${checkin.name}`} className="mt-4 flex w-full items-center gap-4 text-left cursor-pointer">
      <span className={checkin.isCloseFriendsOnly ? 'shrink-0 rounded-full ring-2 ring-emerald-400 ring-offset-2' : 'shrink-0'}><ProfileAvatar size="lg" shape="cloud" glow="none" src={checkin.avatar ?? undefined} alt={checkin.name} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 truncate text-sm font-bold text-app-black dark:text-zinc-100">{checkin.name}</span>
          {isFriend && <span className="shrink-0 rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[10px] font-black text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">Ami</span>}
        </span>
        {checkin.note && <span className="mt-0.5 block text-sm text-zinc-700 dark:text-zinc-300">{checkin.note}</span>}
        <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">{checkinRemainingLabel(checkin.expiresAt)}</span>
      </span>
    </button>
  </div>
);
