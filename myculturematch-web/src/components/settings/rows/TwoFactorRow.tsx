import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { TwoFactorStartResult } from '@/src/services/settingsService';
import { TwoFactorCodeForm } from './TwoFactorCodeForm';

interface TwoFactorRowProps {
  twoFactor: boolean;
  onStartTwoFactor: () => Promise<TwoFactorStartResult>;
  onVerifyTwoFactor: (code: string) => Promise<unknown>;
  onDisableTwoFactor: (code: string) => Promise<unknown>;
}

type Mode = 'idle' | 'setup' | 'disable';

/** 2FA via le parcours TOTP dédié ; l'état affiché vient de la réponse serveur
 * (le hook recharge le cache settings après verify/disable). */
export const TwoFactorRow: React.FC<TwoFactorRowProps> = ({ twoFactor, onStartTwoFactor, onVerifyTwoFactor, onDisableTwoFactor }) => {
  const [mode, setMode] = useState<Mode>('idle');
  const [setup, setSetup] = useState<TwoFactorStartResult | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const startSetup = async () => {
    setStarting(true);
    setStartError(null);
    try {
      setSetup(await onStartTwoFactor());
      setMode('setup');
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Could not start setup. Try again.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="py-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-app-gray dark:text-zinc-400" />
          </div>
          <div>
            <h4 className="font-extrabold text-sm text-app-black dark:text-zinc-200 leading-snug">
              Two-factor authentication {twoFactor ? <span className="text-app-gray dark:text-zinc-500 font-bold">· On</span> : null}
            </h4>
            <p className="text-xs text-app-gray dark:text-zinc-400 leading-snug mt-0.5">
              Add an extra layer of security to safeguard your ceremonial contributions
            </p>
          </div>
        </div>
        {mode === 'idle' && (
          twoFactor ? (
            <button type="button" onClick={() => setMode('disable')} className="shrink-0 rounded-md border border-app-border dark:border-zinc-800 px-4 py-2 text-sm font-bold text-app-black dark:text-zinc-200 cursor-pointer">
              Turn off…
            </button>
          ) : (
            <button type="button" onClick={() => void startSetup()} disabled={starting} className="shrink-0 rounded-md bg-zinc-800 dark:bg-zinc-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
              {starting ? 'Starting…' : 'Set up…'}
            </button>
          )
        )}
      </div>
      {startError && <p role="alert" className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">{startError}</p>}
      {mode === 'setup' && setup && (
        <TwoFactorCodeForm
          submitLabel="Confirm code"
          qrCodeDataUrl={setup.qrCodeDataUrl}
          secret={setup.secret}
          onCancel={() => { setMode('idle'); setSetup(null); }}
          onConfirm={async (code) => { await onVerifyTwoFactor(code); setMode('idle'); setSetup(null); }}
        />
      )}
      {mode === 'disable' && (
        <TwoFactorCodeForm
          submitLabel="Confirm turn off"
          onCancel={() => setMode('idle')}
          onConfirm={async (code) => { await onDisableTwoFactor(code); setMode('idle'); }}
        />
      )}
    </div>
  );
};
