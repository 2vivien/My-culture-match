import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';

const h = vi.hoisted(() => ({ db: { execute: vi.fn() }, logger: { warn: vi.fn(), info: vi.fn() } }));
vi.mock('../../../src/infrastructure/database', () => ({
  db: h.db,
  schema: { productEvents: { id: 'product_events.id', createdAt: 'product_events.created_at' } },
}));
vi.mock('../../../src/middleware/logger', () => ({ logger: h.logger }));

import { purgeProductEvents } from '../../../src/modules/analytics/product-events.service';

beforeEach(() => vi.clearAllMocks());

describe('product_events — rétention (#369 : compteur driver `count`, rattrapage borné)', () => {
  it('lit le compteur `count` du driver et s’arrête sur un lot partiel', async () => {
    h.db.execute.mockResolvedValueOnce({ count: 7 });
    await expect(purgeProductEvents(90)).resolves.toBe(7);
    expect(h.db.execute).toHaveBeenCalledTimes(1);
    const query = new PgDialect().sqlToQuery(h.db.execute.mock.calls[0]![0]);
    expect(query.sql.toLowerCase()).toContain('limit $2');
    expect(query.params).toEqual([expect.any(Date), 1000]);
    expect(h.logger.warn).not.toHaveBeenCalled();
    expect(h.logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: 7, signal: 'product_events_purge' }),
      'product_events : purge effectuée',
    );
  });

  it('accepte rowCount en repli (anciens doubles)', async () => {
    h.db.execute.mockResolvedValueOnce({ rowCount: 3 });
    await expect(purgeProductEvents(90)).resolves.toBe(3);
  });

  it('rattrape les lots pleins dans la même passe jusqu’au lot partiel', async () => {
    h.db.execute.mockResolvedValueOnce({ count: 1000 }).mockResolvedValueOnce({ count: 1000 }).mockResolvedValueOnce({ count: 5 });
    await expect(purgeProductEvents(90)).resolves.toBe(2005);
    expect(h.db.execute).toHaveBeenCalledTimes(3);
    expect(h.logger.warn).not.toHaveBeenCalled();
    expect(h.logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: 2005, signal: 'product_events_purge' }),
      'product_events : purge effectuée',
    );
  });

  it('alerte de backlog quand le budget de temps est épuisé sur un lot plein', async () => {
    h.db.execute.mockResolvedValueOnce({ count: 1000 });
    await expect(purgeProductEvents(90, 1000, 0)).resolves.toBe(1000);
    expect(h.db.execute).toHaveBeenCalledTimes(1);
    expect(h.logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: 1000, batchSize: 1000, days: 90, signal: 'product_events_purge_backlog' }),
      'product_events : purge retardée, budget épuisé sur lot complet',
    );
  });

  it('reste silencieuse sur un lot partiel', async () => {
    h.db.execute.mockResolvedValueOnce({ count: 7 });
    await purgeProductEvents(90);
    expect(h.logger.warn).not.toHaveBeenCalled();
  });
});
