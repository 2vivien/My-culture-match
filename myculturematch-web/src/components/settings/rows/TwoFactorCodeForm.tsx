import React, { useState } from 'react';

interface TwoFactorCodeFormProps {
  submitLabel: string;
  qrCodeDataUrl?: string;
  secret?: string;
  onConfirm: (code: string) => Promise<void>;
  onCancel: () => void;
}

/** Formulaire de code TOTP : envoi au parcours dédié, erreur serveur visible inline. */
export const TwoFactorCodeForm: React.FC<TwoFactorCodeFormProps> = ({ submitLabel, qrCodeDataUrl, secret, onConfirm, onCancel }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = /^\d{6}$/.test(code);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="py-4">
      {qrCodeDataUrl && (
        <div className="flex flex-wrap items-start gap-4">
          <img src={qrCodeDataUrl} alt="QR code to scan with your authenticator app" className="h-36 w-36 rounded-md border border-app-border dark:border-zinc-800" />
          <div className="min-w-0 flex-1 text-xs text-app-gray dark:text-zinc-400">
            <p>Scan this QR code with your authenticator app, then enter the 6-digit code it shows.</p>
            {secret && (
              <p className="mt-2">
                Manual key: <code className="break-all font-mono text-app-black dark:text-zinc-200">{secret}</code>
              </p>
            )}
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          aria-label="6-digit authenticator code"
          className="w-32 rounded-md border border-app-border dark:border-zinc-800 bg-transparent px-3 py-2 text-sm tabular-nums text-app-black dark:text-zinc-200"
        />
        <button
          type="button" disabled={!valid || busy} onClick={() => void submit()}
          className="rounded-md bg-zinc-800 dark:bg-zinc-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          {busy ? 'Checking…' : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="px-2 py-2 text-sm font-semibold text-app-gray dark:text-zinc-400 cursor-pointer disabled:opacity-40">
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
};
