/** Bornes du rebuild incrémental : fenêtre récente, pas O(M×T) sur toute la conversation. */
export const MEMORY_BOUNDS = { messages: 400, phases: 12, memories: 24 } as const;

/** Garde les `limit` éléments les plus récents dans leur ordre d'origine. */
export function takeRecent<T>(rows: readonly T[], limit: number): T[] {
  if (limit <= 0 || rows.length === 0) return [];
  return [...rows].slice(Math.max(0, rows.length - limit));
}
