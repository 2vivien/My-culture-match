import React from 'react';
import { RefreshCw, UsersRound } from 'lucide-react';

interface Props {
  onRetry: () => void;
}

const ERROR_TITLE = 'Impossible de charger les check-ins';
const ERROR_HINT = 'Vérifie ta connexion puis réessaie. La carte reste consultable et explorable.';

/** Message centré sur la carte : chargement des check-ins impossible. Aucune présence n'est un état silencieux. */
export const MapStateNotice: React.FC<Props> = ({ onRetry }) => (
  <div className="absolute inset-x-4 top-[210px] z-30 mx-auto max-w-sm pointer-events-none" role="alert">
    <div className="pointer-events-auto rounded-3xl bg-white/95 p-5 text-center shadow-2xl dark:bg-zinc-950/95">
      <UsersRound className="mx-auto h-6 w-6 text-zinc-500" aria-hidden />
      <h3 className="mt-2 text-sm font-black">{ERROR_TITLE}</h3>
      <p className="mt-1 text-xs leading-5 text-zinc-500">{ERROR_HINT}</p>
      <button type="button" onClick={onRetry} className="mt-3 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-4 py-2 text-xs font-black text-white dark:bg-white dark:text-black">
        <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
      </button>
    </div>
  </div>
);
