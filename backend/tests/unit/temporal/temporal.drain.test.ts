import { describe, it, expect, vi } from 'vitest';
import { drainBatches } from '../../../src/modules/temporal-messages/temporal.drain';

describe('messages temporels — débit borné', () => {
  it('draine jusquà épuisement', async () => {
    const run = vi.fn().mockResolvedValueOnce(100).mockResolvedValueOnce(40).mockResolvedValueOnce(0);
    expect(await drainBatches(run, 100, 1000)).toBe(140);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('sarrête au plafond même si la source reste pleine', async () => {
    const run = vi.fn().mockResolvedValue(100);
    expect(await drainBatches(run, 100, 250)).toBe(250);
    expect(run.mock.calls.map((c) => c[0])).toEqual([100, 100, 50]);
  });
});
