/**
 * Fil « Abonnements » hybride (#173) : fusion des posts poussés à la publication (ZSET Redis, comptes ordinaires)
 * et des posts lus à la demande pour les comptes populaires suivis (au-delà du seuil, le push est sauté).
 * Fonction pure : tri par date décroissante, sans doublon, bornée.
 */
export function mergeFollowingCandidates(
  pushed: ReadonlyArray<readonly [postId: string, timestampMs: number]>,
  pulled: ReadonlyArray<readonly [postId: string, timestampMs: number]>,
  limit: number,
): string[] {
  const newest = new Map<string, number>();
  for (const [id, ts] of [...pushed, ...pulled]) {
    const prev = newest.get(id);
    if (prev === undefined || ts > prev) newest.set(id, ts);
  }
  return [...newest.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, limit)
    .map(([id]) => id);
}

/** Convertit la réponse `ZREVRANGE … WITHSCORES` ([id, score, id, score…]) en paires. */
export function pairsFromWithScores(flat: readonly string[]): Array<[string, number]> {
  const out: Array<[string, number]> = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i]!, Number(flat[i + 1])]);
  return out;
}
