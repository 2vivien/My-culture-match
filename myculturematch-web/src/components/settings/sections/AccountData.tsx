import React, { useState } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { userService } from '@/src/services/userService';
import { authService } from '@/src/services/authService';
import { ApiError } from '@/src/services/api';
import { navigate } from '@/src/lib/router';
import {
  DELETE_CONFIRMATION,
  accountErrorMessage,
  canSubmitDeletion,
  exportFilename,
  normalizeOtp,
} from '@/src/lib/accountData';

const errorText = (err: unknown, fallback: string) =>
  err instanceof ApiError ? accountErrorMessage(err.code, err.message || fallback) : fallback;

/** Télécharge un objet JSON sous forme de fichier, sans passer par une URL serveur. */
function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

type DeleteStep = 'warning' | 'code';

const DeleteAccountDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [step, setStep] = useState<DeleteStep>('warning');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    try {
      await userService.requestDeleteCode();
      setCodeSent(true);
      setStep('code');
    } catch (err) {
      setError(errorText(err, 'Impossible d’envoyer le code. Réessaie.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDeletion = async () => {
    if (!canSubmitDeletion(otp, confirmation)) return;
    setBusy(true);
    setError(null);
    try {
      await userService.deleteAccount(normalizeOtp(otp), confirmation.trim());
      // Le serveur a révoqué la session : on nettoie l'état local et on revient à l'accueil.
      await authService.logout();
      navigate('Home');
    } catch (err) {
      setError(errorText(err, 'La suppression a échoué. Réessaie.'));
      setBusy(false);
    }
  };

  const field = 'mt-1 w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 text-sm font-normal outline-none focus:border-zinc-950 dark:focus:border-white';

  return (
    <Dialog onClose={onClose} labelledBy="delete-account-title" className="fixed inset-0 z-[80] bg-black/50 flex items-end sm:items-center justify-center p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white dark:bg-zinc-950 rounded-3xl p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="delete-account-title" className="text-lg font-black flex items-center gap-2 text-red-600">
            <Trash2 className="w-5 h-5" aria-hidden /> Supprimer mon compte
          </h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 'warning' ? (
          <div className="mt-4 space-y-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
            <p><b className="text-zinc-950 dark:text-white">Cette action est définitive.</b> Ton profil, tes posts, commentaires, messages, stories et fichiers seront supprimés et ne pourront pas être récupérés.</p>
            <p>Si tu as créé une communauté, sa propriété passe à son plus ancien modérateur ; sans successeur, ses posts privés sont supprimés.</p>
            <p>Pense à <b>télécharger tes données</b> avant de continuer.</p>
            <p>Pour confirmer qu’il s’agit bien de toi, nous allons envoyer un code à l’adresse email du compte.</p>
            <button type="button" onClick={() => void sendCode()} disabled={busy} className="w-full mt-2 py-3 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black text-sm font-black disabled:opacity-40">
              {busy ? 'Envoi du code…' : 'Recevoir le code par email'}
            </button>
          </div>
        ) : (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); void confirmDeletion(); }}>
            {codeSent && <p className="text-xs text-zinc-500">Un code à 6 chiffres vient d’être envoyé à l’email du compte. Il expire dans quelques minutes.</p>}
            <label className="block text-xs font-black">
              Code reçu par email
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={9}
                placeholder="123456"
                className={field}
              />
            </label>
            <label className="block text-xs font-black">
              Recopie « {DELETE_CONFIRMATION} »
              <input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" className={field} />
            </label>
            <button type="submit" disabled={busy || !canSubmitDeletion(otp, confirmation)} className="w-full py-3 rounded-2xl bg-red-600 text-white text-sm font-black disabled:opacity-40">
              {busy ? 'Suppression…' : 'Supprimer définitivement mon compte'}
            </button>
            <button type="button" onClick={() => void sendCode()} disabled={busy} className="w-full text-xs font-bold text-zinc-500 underline disabled:opacity-40">
              Renvoyer un code
            </button>
          </form>
        )}

        {error && <p role="alert" className="mt-3 text-xs font-bold text-red-600">{error}</p>}
      </div>
    </Dialog>
  );
};

/** Réglages « Mes données » : droit d'accès (export) et droit à l'effacement (suppression du compte). */
export const AccountData: React.FC = () => {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportDone, setExportDone] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const exportData = async () => {
    setExporting(true);
    setExportError(null);
    setExportDone(false);
    try {
      const data = await userService.exportData();
      downloadJson(data, exportFilename(new Date()));
      setExportDone(true);
    } catch (err) {
      setExportError(errorText(err, 'L’export a échoué. Réessaie.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <h2 className="text-xs uppercase font-extrabold tracking-wider text-app-gray dark:text-zinc-500 mb-4">
        Mes données
      </h2>
      <div className="divide-y divide-app-border/40 dark:divide-zinc-800/40">
        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="block text-sm font-extrabold text-app-black dark:text-zinc-300">Télécharger mes données</span>
            <span className="block text-xs text-app-gray dark:text-zinc-500 mt-0.5">Profil, posts, commentaires, messages, connexions et préférences, au format JSON.</span>
            {exportDone && <span role="status" className="block text-xs font-bold text-emerald-600 mt-1">Fichier téléchargé.</span>}
            {exportError && <span role="alert" className="block text-xs font-bold text-red-600 mt-1">{exportError}</span>}
          </div>
          <button type="button" onClick={() => void exportData()} disabled={exporting} className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-zinc-200 dark:border-zinc-800 text-xs font-black disabled:opacity-40">
            <Download className="w-4 h-4" aria-hidden /> {exporting ? 'Préparation…' : 'Télécharger'}
          </button>
        </div>
        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="block text-sm font-extrabold text-red-600">Supprimer mon compte</span>
            <span className="block text-xs text-app-gray dark:text-zinc-500 mt-0.5">Suppression définitive, confirmée par un code envoyé par email.</span>
          </div>
          <button type="button" onClick={() => setDeleting(true)} className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-red-200 dark:border-red-900 text-red-600 text-xs font-black">
            <Trash2 className="w-4 h-4" aria-hidden /> Supprimer
          </button>
        </div>
      </div>
      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
    </div>
  );
};
