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

describe('product_events — rétention', () => {
  it('purge au plus un lot de 1000 lignes par exécution et renvoie le nombre supprimé', async () => {
    h.db.execute.mockResolvedValueOnce({ rowCount: 7 });
    await expect(purgeProductEvents(90)).resolves.toBe(7);
    expect(h.db.execute).toHaveBeenCalledTimes(1);
    const query = new PgDialect().sqlToQuery(h.db.execute.mock.calls[0]![0]);
    expect(query.sql.toLowerCase()).toContain('limit $2');
    expect(query.params).toEqual([expect.any(Date), 1000]);
    expect(h.logger.warn).not.toHaveBeenCalled();
  });

  it('alerte quand le lot est plein (backlog probable)', async () => {
    h.db.execute.mockResolvedValueOnce({ rowCount: 1000 });
    await expect(purgeProductEvents(90)).resolves.toBe(1000);
    expect(h.logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: 1000, batchSize: 1000, days: 90, signal: 'product_events_purge_backlog' }),
      'product_events : purge retardée, lot complet',
    );
  });

  it('reste silencieuse sur un lot partiel', async () => {
    h.db.execute.mockResolvedValueOnce({ rowCount: 7 });
    await purgeProductEvents(90);
    expect(h.logger.warn).not.toHaveBeenCalled();
    expect(h.logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: 7, signal: 'product_events_purge' }),
      'product_events : purge effectuée',
    );
  });
});
