import React, { useState } from 'react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface OtpFormProps {
  email: string;
  isLoading?: boolean;
  error?: string | null;
  onSubmit: (code: string) => void;
  onResend: () => void;
}

/** Masque le milieu de la partie locale d'un email (2 premiers + points + 2 derniers), domaine conservé. */
const maskEmail = (value: string): string => {
  const at = value.lastIndexOf('@');
  if (at <= 0) return value;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length <= 2) return `••@${domain}`;
  if (local.length <= 4) return `${local.charAt(0)}••••${local.slice(-1)}@${domain}`;
  return `${local.slice(0, 2)}••••••${local.slice(-2)}@${domain}`;
};

export const OtpForm: React.FC<OtpFormProps> = ({
  email,
  isLoading = false,
  error = null,
  onSubmit,
  onResend,
}) => {
  const [code, setCode] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length === 6 && !isLoading) onSubmit(code);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex items-center gap-3 p-3 bg-zinc-50 dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
        <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          Un code à 6 chiffres a été envoyé à <span className="font-bold text-zinc-800 dark:text-zinc-200">{maskEmail(email)}</span>.
          Vérifiez votre boîte mail pour continuer.
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="otp-code"
          className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block"
        >
          Code de vérification
        </label>
        <input
          id="otp-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="xxxxxx"
          aria-invalid={!!error}
          className={cn(
            'w-full px-4 py-4 bg-zinc-50 dark:bg-zinc-900 border rounded-2xl outline-none text-zinc-900 dark:text-white text-center text-2xl font-black tracking-[0.5em] transition-colors placeholder:text-zinc-300 dark:placeholder:text-zinc-600',
            error
              ? 'border-red-400 focus:border-red-500'
              : 'border-zinc-200 dark:border-zinc-800 focus:border-primary dark:focus:border-primary'
          )}
        />
        {error && (
          <p className="text-xs font-bold text-red-500 mt-1" role="alert">
            {error}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={code.length !== 6 || isLoading}
        className="w-full py-4 px-6 bg-primary text-white rounded-2xl font-bold hover:bg-opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:bg-opacity-50 shadow-md shadow-primary/10 cursor-pointer"
      >
        {isLoading ? (
          <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <>
            <span>Vérifier</span>
            <ArrowRight className="w-5 h-5" />
          </>
        )}
      </button>

      <p className="text-center text-xs text-zinc-400">
        Code non reçu ?{' '}
        <button
          type="button"
          onClick={onResend}
          className="font-bold text-primary hover:underline cursor-pointer"
        >
          Renvoyer le code
        </button>
      </p>
    </form>
  );
};
