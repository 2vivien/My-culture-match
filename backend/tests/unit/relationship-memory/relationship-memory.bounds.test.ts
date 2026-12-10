import { describe, it, expect } from 'vitest';
import { MEMORY_BOUNDS, takeRecent } from '../../../src/modules/relationship-memory/relationship-memory.bounds';

describe('relationship memory — rebuild borné', () => {
  it('garde les éléments récents dans leur ordre', () => {
    const rows = [1, 2, 3, 4, 5];
    expect(takeRecent(rows, 3)).toEqual([3, 4, 5]);
    expect(takeRecent(rows, 10)).toEqual(rows);
    expect(takeRecent(rows, 0)).toEqual([]);
  });

  it('les plafonds restent ceux de la décision', () => {
    expect(MEMORY_BOUNDS).toEqual({ messages: 400, phases: 12, memories: 24 });
  });
});
