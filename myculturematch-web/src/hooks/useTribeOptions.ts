import { useQuery } from '@tanstack/react-query';
import { postService } from '@/src/services/postService';
import { useAppStore } from '@/src/stores/useAppStore';

/** Tribus sélectionnables (GET /api/tribes, authentifié) — requête partagée feed/recherche/composer, jamais en invité (401 évités). */
export function useTribeOptions() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['tribe-options'],
    queryFn: postService.getTribes,
    staleTime: 1000 * 60 * 5,
    enabled: isAuthenticated,
  });
}
