import React, { useState } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  tribeName: string;
  onClose: () => void;
  onSubmit: (comment: string) => Promise<void>;
}

/** Popup de candidature au poste de modérateur (commentaire facultatif). */
export const TribuModeratorRequestModal: React.FC<Props> = ({ open, tribeName, onClose, onSubmit }) => {
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const submit = async () => {
    setSending(true);
    setError('');
    try {
      await onSubmit(comment);
      setDone(true);
    } catch {
      setError("L'envoi a échoué — ton message est conservé, réessaie.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-[24px] bg-white dark:bg-zinc-900 border border-app-border dark:border-zinc-800 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-app-black dark:text-white">Demande de modérateur</h3>
            <p className="mt-1 text-xs text-zinc-500">v/{tribeName}</p>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="rounded-full p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>

        {done ? (
          <p className="mt-6 rounded-xl bg-zinc-100 dark:bg-zinc-800 px-4 py-4 text-sm font-bold">
            Ta demande a été envoyée aux modérateurs.
          </p>
        ) : (
          <>
            <p className="mt-5 text-xs text-zinc-500">
              Explique pourquoi tu aimerais aider à modérer cette communauté. Ce champ est facultatif.
            </p>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ton message (facultatif)"
              className="mt-3 w-full h-28 resize-none rounded-xl border border-app-border bg-zinc-50 dark:bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-zinc-400"
            />
            {error && (
              <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-300">
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-3">
              <button type="button" onClick={onClose} className="rounded-full bg-zinc-100 px-5 py-2.5 text-xs font-bold cursor-pointer">Annuler</button>
              <button type="button" onClick={() => void submit()} disabled={sending} className="rounded-full bg-zinc-200 border border-zinc-400 px-5 py-2.5 text-xs font-black cursor-pointer disabled:opacity-50">
                {sending ? 'Envoi…' : 'Envoyer la demande'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
