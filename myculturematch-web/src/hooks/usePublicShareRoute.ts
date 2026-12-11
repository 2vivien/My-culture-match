import { useEffect, useState } from 'react';
import { getPublicShareToken } from '@/src/lib/router';

/**
 * Lit le token directement dans l'URL, hors des stores : la page `/partage/:token`
 * reste rendue même pour un visiteur sans compte et pour un utilisateur non onboardé.
 */
export function usePublicShareRoute(): string | null {
  const [token, setToken] = useState<string | null>(() => getPublicShareToken());

  useEffect(() => {
    const sync = () => setToken(getPublicShareToken());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  return token;
}
