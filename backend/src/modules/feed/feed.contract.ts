/**
 * Contrat de pagination/filtrage du feed. Fonctions pures : le comportement legacy (flags OFF)
 * doit rester identique à main, sans Redis ni signal communauté.
 */

/**
 * Legacy : limite brute du contrat HTTP (`z.coerce.number().min(1).max(50)`), comme sur main.
 * V2 : plancher de 10 pour que le quota de format puisse s'appliquer, plafond 50.
 */
export function resolveFeedPageLimit(limit: number, feedV2: boolean): number {
  return feedV2 ? Math.min(Math.max(limit, 10), 50) : limit;
}

/** Auteurs bloqués et posts propres exclus dans les deux contrats ; « déjà vus » uniquement en V2. */
export function filterFeedCandidates<T extends { id: string; author: { id: string } }>(
  posts: readonly T[],
  blocked: ReadonlySet<string>,
  viewerId: string,
  seenIds: ReadonlySet<string> | null,
): T[] {
  return posts.filter((p) => !blocked.has(p.author.id) && p.author.id !== viewerId && (seenIds === null || !seenIds.has(p.id)));
}

/** Découpage d'une page hors quota communauté (le quota V2 gère son propre découpage). */
export function paginateFeed<T>(scored: readonly T[], offset: number, limit: number, feedV2: boolean): { items: T[]; consumed: number } {
  const items = scored.slice(offset, offset + resolveFeedPageLimit(limit, feedV2));
  return { items, consumed: offset + items.length };
}
