/** Draine des lots bornés jusqu'à épuisement ou plafond horaire (pas de boucle infinie). */
export async function drainBatches(run: (limit: number) => Promise<number>, batch = 100, max = 1000): Promise<number> {
  let total = 0;
  while (total < max) {
    const n = await run(Math.min(batch, max - total));
    total += Math.max(0, n);
    if (n < batch) break;
  }
  return total;
}
