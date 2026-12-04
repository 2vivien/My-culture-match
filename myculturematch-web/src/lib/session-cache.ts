import { queryClient } from './queryClient';

/**
 * Purge les caches dépendants de la session. À appeler à la déconnexion et
 * dès qu'une identité est restaurée, avant toute lecture de données privées.
 */
export function clearPersonalCaches(): void {
  queryClient.clear();
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('profile:')) localStorage.removeItem(key);
    }
  } catch {
    // stockage local indisponible : le cache React Query est déjà purgé.
  }
}
