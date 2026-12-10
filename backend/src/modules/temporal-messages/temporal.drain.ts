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
