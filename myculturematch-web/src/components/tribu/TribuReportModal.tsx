import React, { useState } from 'react';
import { X } from 'lucide-react';
import { tribuService } from '@/src/services/tribuService';

interface TribuReportModalProps {
  open: boolean;
  tribeId: string;
  tribeName: string;
  onClose: () => void;
}

const REASONS = [
  'Contenu illégal',
  'Harcèlement ou haine',
  'Spam ou publicité',
  'Contenu trompeur',
  'Autre problème',
];

/** Popup « Signaler la communauté » ouverte depuis le bouton « … ». */
export const TribuReportModal: React.FC<TribuReportModalProps> = ({ open, tribeId, tribeName, onClose }) => {
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const submit = async () => {
    if (!reason || sending) return;
    setSending(true);
    setError('');
    try {
      await tribuService.reportTribe(tribeId, `${reason}${detail.trim() ? ` — ${detail.trim()}` : ''}`);
      setSent(true);
    } catch {
      setError('Impossible d’envoyer le signalement. Réessaie.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-[24px] bg-white dark:bg-zinc-900 border border-app-border dark:border-zinc-800 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-app-black dark:text-white">Signaler la communauté</h3>
            <p className="mt-1 text-xs text-app-gray">v/{tribeName}</p>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="rounded-full p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>

        {error && <p className="mt-4 text-xs font-bold text-red-500">{error}</p>}
        {sent ? (
          <p className="mt-6 rounded-xl bg-zinc-100 dark:bg-zinc-800 px-4 py-4 text-sm font-bold text-app-black dark:text-zinc-100">
            Merci, votre signalement a été enregistré.
          </p>
        ) : (
          <>
            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-app-gray">Quel est le problème ?</p>
            <div className="mt-3 space-y-2">
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-bold cursor-pointer transition-colors ${
                    reason === r
                      ? 'border-app-black bg-zinc-100 dark:bg-zinc-800 text-app-black dark:text-white'
                      : 'border-app-border text-app-gray hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <textarea
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="Décrivez le souci (facultatif)"
              className="mt-4 w-full h-24 resize-none rounded-xl border border-app-border bg-zinc-50 dark:bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-zinc-400"
            />
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!reason || sending}
              className="mt-4 w-full rounded-full bg-zinc-900 dark:bg-zinc-100 px-6 py-3 text-sm font-black text-white dark:text-zinc-900 cursor-pointer disabled:opacity-40"
            >
              Envoyer le signalement
            </button>
          </>
        )}
      </div>
    </div>
  );
};
