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
    ? 'bg-[#0095F6] text-white hover:bg-[#1877F2]'
    : 'bg-zinc-200/80 text-zinc-900 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700';
  return (
    <button
      type="button"
      onClick={onClick ? () => onClick() : undefined}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`rounded-2xl px-5 py-3.5 text-sm font-black transition-colors disabled:opacity-50 ${colors} ${className}`}
    >
      {label}
    </button>
  );
};
