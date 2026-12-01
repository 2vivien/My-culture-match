import React from 'react';
import { createPortal } from 'react-dom';
import { FileText, X } from 'lucide-react';
import { CommunitiesIcon } from '@/src/components/ui/CommunitiesIcon';

interface CreateChoiceModalProps {
  open: boolean;
  onClose: () => void;
  onPost: () => void;
  onCommunity: () => void;
}

/** Petit popup du navbar « Create » : choisir un post ou une communauté. */
export const CreateChoiceModal: React.FC<CreateChoiceModalProps> = ({
  open, onClose, onPost, onCommunity,
}) => {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs rounded-2xl bg-white dark:bg-zinc-900 border border-app-border dark:border-zinc-800 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black">Créer</h3>
          <button onClick={onClose} aria-label="Fermer" className="rounded-full p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>
        <p className="mt-1 text-xs text-zinc-500">Que veux-tu créer ?</p>
        <div className="mt-4 space-y-2">
          <button type="button" onClick={onPost} className="flex w-full items-center gap-3 rounded-xl bg-zinc-50 dark:bg-zinc-800 p-3 text-left cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-zinc-900"><FileText className="h-4 w-4" /></span>
            <span className="text-sm font-bold">Un post</span>
          </button>
          <button type="button" onClick={onCommunity} className="flex w-full items-center gap-3 rounded-xl bg-zinc-50 dark:bg-zinc-800 p-3 text-left cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-zinc-900"><CommunitiesIcon className="h-4 w-4" /></span>
            <span className="text-sm font-bold">Une communauté</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
