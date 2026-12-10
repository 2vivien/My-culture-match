import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

vi.mock('drizzle-orm', () => ({ asc: (c: unknown) => c, gt: (c: unknown, v: unknown) => [c, v] }));

const h = vi.hoisted(() => ({
  db: { select: vi.fn() }, redis: { get: vi.fn(), set: vi.fn(), del: vi.fn() },
  warn: vi.fn(), inc: vi.fn(), recompute: vi.fn(),
}));
vi.mock('../../../src/infrastructure/database', () => ({ db: h.db, schema: { tribes: { id: 'tribes.id' } } }));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/middleware/logger', () => ({ logger: { warn: h.warn } }));
vi.mock('../../../src/infrastructure/monitoring/metrics', () => ({ communityQualityPagesTotal: { inc: h.inc } }));
vi.mock('../../../src/modules/recommendation/data/community-quality.aggregate', () => ({ recomputeQualityForTribes: h.recompute }));

import { QUALITY_PAGE_SIZE, recomputeCommunityQuality } from '../../../src/modules/recommendation/data/community-quality.batch';

beforeEach(() => {
  vi.clearAllMocks();
  h.redis.get.mockResolvedValue(null);
  h.recompute.mockResolvedValue(2);
});

describe('agrégat qualité — borne nocturne', () => {
  it('ne traite qu’une page bornée, avance le curseur et signale la reprise', async () => {
    expect(QUALITY_PAGE_SIZE).toBe(200);
    h.db.select.mockReturnValueOnce(chain([{ id: 't1' }, { id: 't2' }]));
    await expect(recomputeCommunityQuality(new Date(), 2)).resolves.toBe(2);
    expect(h.recompute).toHaveBeenCalledWith(['t1', 't2'], expect.any(Date));
    expect(h.redis.set).toHaveBeenCalledWith('community:quality:cursor', 't2');
    expect(h.inc).toHaveBeenCalledOnce();
    expect(h.warn).toHaveBeenCalledOnce();
  });

  it('réinitialise le curseur quand toutes les tribus ont été traitées', async () => {
    h.redis.get.mockResolvedValue('t200');
    h.db.select.mockReturnValueOnce(chain([]));
    await expect(recomputeCommunityQuality()).resolves.toBe(0);
    expect(h.redis.del).toHaveBeenCalledWith('community:quality:cursor');
    expect(h.recompute).not.toHaveBeenCalled();
  });
});
