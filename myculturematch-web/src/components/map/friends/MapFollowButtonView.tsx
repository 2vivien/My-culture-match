import type { FC } from 'react';

interface Props {
  label: string;
  ariaLabel: string;
  disabled: boolean;
  primary?: boolean;
  className?: string;
  onClick?: () => void;
}

/** Présentation du bouton Suivre/Demandé/Suivi : aucune logique de relation ici. */
export const MapFollowButtonView: FC<Props> = ({ label, ariaLabel, disabled, primary = false, className = '', onClick }) => {
  const colors = primary
    ? 'bg-[#0095F6] hover:bg-[#1877F2] text-white'
    : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-app-black dark:text-zinc-100';
  return (
    <button
      type="button"
      onClick={onClick ? () => onClick() : undefined}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg px-4 py-2 text-sm font-bold transition-colors disabled:opacity-60 ${colors} ${className}`}
    >
      {label}
    </button>
  );
};
