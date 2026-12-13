import React from 'react';
import { Chrome, Apple } from 'lucide-react';
import type { TwoFactorStartResult } from '@/src/services/settingsService';
import { ConnectionRow } from '../rows/ConnectionRow';
import { TwoFactorRow } from '../rows/TwoFactorRow';

interface AccountAuthProps {
  googleConnected: boolean;
  appleConnected: boolean;
  twoFactor: boolean;
  onStartTwoFactor: () => Promise<TwoFactorStartResult>;
  onVerifyTwoFactor: (code: string) => Promise<unknown>;
  onDisableTwoFactor: (code: string) => Promise<unknown>;
}

export const AccountAuth: React.FC<AccountAuthProps> = ({
  googleConnected,
  appleConnected,
  twoFactor,
  onStartTwoFactor,
  onVerifyTwoFactor,
  onDisableTwoFactor,
}) => {
  return (
    <div>
      <h2 className="text-xs uppercase font-extrabold tracking-wider text-app-gray dark:text-zinc-500 mb-4">
        Account authorization
      </h2>
      <div className="divide-y divide-app-border/40 dark:divide-zinc-800/40">
        <ConnectionRow
          icon={<Chrome className="w-5 h-5 text-app-gray dark:text-zinc-400" />}
          title="Google"
          description="Linking happens when you sign in with Google using this account's e-mail; the status below is the server record."
          isConnected={googleConnected}
        />
        <ConnectionRow
          icon={<Apple className="w-5 h-5 text-app-gray dark:text-zinc-400" />}
          title="Apple"
          description="Apple sign-in is not available in the web app yet; the status below is the server record."
          isConnected={appleConnected}
        />
        <TwoFactorRow
          twoFactor={twoFactor}
          onStartTwoFactor={onStartTwoFactor}
          onVerifyTwoFactor={onVerifyTwoFactor}
          onDisableTwoFactor={onDisableTwoFactor}
        />
      </div>
    </div>
  );
};
