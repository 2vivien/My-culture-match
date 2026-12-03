import React from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  tribeName: string;
  pending?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Confirmation avant de quitter une communauté (le créateur ne la voit jamais). */
export const TribuLeaveModal: React.FC<Props> = ({ open, tribeName, pending, onClose, onConfirm }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-[24px] bg-white dark:bg-zinc-900 border border-app-border dark:border-zinc-800 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-app-black dark:text-white">Quitter la communauté ?</h3>
            <p className="mt-1 text-xs text-zinc-500">v/{tribeName}</p>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="rounded-full p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-app-black dark:text-zinc-200">
          En confirmant, vous quitterez cette communauté. Vous ne pourrez plus y publier, mais vous pourrez toujours aimer et commenter ses publications.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-full bg-zinc-100 dark:bg-zinc-800 px-5 py-2.5 text-xs font-bold cursor-pointer">
            Annuler
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="rounded-full bg-[#e77259] px-5 py-2.5 text-xs font-black text-white cursor-pointer disabled:opacity-50"
          >
            {pending ? 'Sortie…' : 'Confirmer la sortie'}
          </button>
        </div>
      </div>
    </div>
  );
};
