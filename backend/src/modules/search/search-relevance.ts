/** Tri par pertinence Meilisearch, puis par id pour un départage stable. */
export function orderByRelevance<T extends { id: string }>(rows: readonly T[], ids: readonly string[]): T[] {
  const rank = new Map(ids.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (rank.get(a.id) ?? ids.length) - (rank.get(b.id) ?? ids.length) || a.id.localeCompare(b.id));
}
