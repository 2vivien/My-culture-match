import React from 'react';
import { cn } from '@/src/lib/utils';

interface ConnectionRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  isConnected: boolean;
  /** Absent = aucun lien/déliaison possible ici : on affiche l'état serveur en lecture seule. */
  onToggle?: () => void;
}

export const ConnectionRow: React.FC<ConnectionRowProps> = ({
  icon,
  title,
  description,
  isConnected,
  onToggle,
}) => {
  return (
    <div className="py-5 flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <h4 className="font-extrabold text-sm text-app-black dark:text-zinc-200 leading-snug">
            {title}
          </h4>
          <p className="text-xs text-app-gray dark:text-zinc-400 leading-snug mt-0.5">
            {description}
          </p>
        </div>
      </div>
      
      {onToggle ? (
        <button
          onClick={onToggle}
          className={cn(
            "px-5 py-2 rounded-full text-sm font-black transition-all cursor-pointer",
            isConnected
              ? "border border-app-border hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900 text-app-black dark:text-zinc-200"
              : "bg-zinc-800 dark:bg-zinc-700 hover:bg-zinc-700 text-white"
          )}
        >
          {isConnected ? 'Disconnect' : 'Connect'}
        </button>
      ) : (
        <span className="shrink-0 rounded-md border border-app-border dark:border-zinc-800 px-3 py-1.5 text-xs font-bold text-app-gray dark:text-zinc-300">
          {isConnected ? 'Connected' : 'Not linked'}
        </span>
      )}
    </div>
  );
};
