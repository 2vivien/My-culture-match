import React from 'react';
import { useUIStore } from '@/src/stores/useUIStore';
import { openDocsSection } from '@/src/lib/router';

export const AuthFooter: React.FC = () => {
  const closeAuthModal = useUIStore((s) => s.closeAuthModal);
  const open = (section: Parameters<typeof openDocsSection>[0]) => (e: React.MouseEvent) => {
    e.preventDefault();
    closeAuthModal();
    openDocsSection(section);
  };
  return (
    <div className="mt-8 text-center text-xs text-zinc-500">
      En continuant, vous acceptez les{' '}
      <a href="/conditions" onClick={open('conditions')} className="font-semibold text-zinc-700 dark:text-zinc-300 hover:underline">
        Conditions d’Utilisation
      </a>{' '}
      et la{' '}
      <a href="/confidentialite" onClick={open('confidentialite')} className="font-semibold text-zinc-700 dark:text-zinc-300 hover:underline">
        Politique de Confidentialité
      </a>{' '}
      de MyCultureMatch.
    </div>
  );
};
