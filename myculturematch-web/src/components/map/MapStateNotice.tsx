import React from 'react';
import { RefreshCw, UsersRound } from 'lucide-react';

interface Props {
  status: 'error' | 'empty';
  onRetry: () => void;
  /** Proposé uniquement quand personne n'a publié : ouvre le parcours check-in. */
  onPublish?: () => void;
}

const ERROR_TITLE = 'Impossible de charger les check-ins';
const ERROR_HINT = 'Vérifie ta connexion puis réessaie. La carte reste consultable et explorable.';
const EMPTY_TITLE = 'Personne n’a publié de présence ici';
const EMPTY_HINT = 'La carte est consultable sans GPS ni partage. Les check-ins des amis autorisés apparaîtront ici : tu peux aussi poser le tien.';

/** Message centré sur la carte : chargement des check-ins impossible, ou aucune présence publiée dans la zone. */
export const MapStateNotice: React.FC<Props> = ({ status, onRetry, onPublish }) => {
  const isError = status === 'error';
  const title = isError ? ERROR_TITLE : EMPTY_TITLE;
  const hint = isError ? ERROR_HINT : EMPTY_HINT;

  return (
    <div className="absolute inset-x-4 top-[210px] z-30 mx-auto max-w-sm pointer-events-none" role={isError ? 'alert' : 'status'}>
      <div className="pointer-events-auto rounded-3xl bg-white/95 p-5 text-center shadow-2xl dark:bg-zinc-950/95">
        <UsersRound className="mx-auto h-6 w-6 text-zinc-500" aria-hidden />
        <h3 className="mt-2 text-sm font-black">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-zinc-500">{hint}</p>
        {isError ? (
          <button type="button" onClick={onRetry} className="mt-3 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-4 py-2 text-xs font-black text-white dark:bg-white dark:text-black">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
          </button>
        ) : onPublish ? (
          <button type="button" onClick={onPublish} className="mt-3 rounded-full bg-zinc-950 px-4 py-2 text-xs font-black text-white dark:bg-white dark:text-black">Partager ma position</button>
        ) : null}
      </div>
    </div>
  );
};
