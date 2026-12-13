/**
 * Nombre de lignes affectées par un DELETE via le driver PostgreSQL du projet :
 * le résultat expose `count` (lu par `affected` dans love.snapshots.retention.ts).
 * `rowCount` n'est accepté qu'en repli pour les doubles de test.
 */
export function affectedRows(result: unknown): number {
  if (!result || typeof result !== 'object') return 0;
  const { count, rowCount } = result as { count?: unknown; rowCount?: unknown };
  const value = Number(count ?? rowCount ?? 0);
  return Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0;
}

/** Draine des lots bornés jusqu'à épuisement ou plafond horaire (pas de boucle infinie). */
export async function drainBatches(run: (limit: number) => Promise<number>, batch = 100, max = 1000): Promise<number> {
  let total = 0;
  while (total < max) {
    const remaining = max - total; const n = await run(Math.min(batch, remaining));
    total += Math.min(Math.max(0, n), remaining);
    if (n < batch) break;
  }
  return total;
}
