import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

const h = vi.hoisted(() => ({
  select: vi.fn(), swipe: vi.fn(), inc: vi.fn(), record: vi.fn(),
}));
vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { select: h.select }, schema };
});
vi.mock('../../../src/infrastructure/monitoring/metrics', () => ({ loveRequestsTotal: { inc: h.inc } }));
vi.mock('../../../src/modules/love/love.swipe', () => ({ swipe: h.swipe }));
vi.mock('../../../src/modules/analytics/product-events.service', () => ({ recordProductEvent: h.record }));
vi.mock('../../../src/modules/consent/consent.service', () => ({
  canLikeForLoveBatch: vi.fn(), viewableFieldsFor: vi.fn(),
}));
vi.mock('../../../src/modules/love/legacy/love-legacy.shared', () => ({ blockedIds: vi.fn() }));
vi.mock('../../../src/modules/love/love.rules', () => ({ computeAge: vi.fn(), maskForViewer: vi.fn() }));

import { declineLoveRequest } from '../../../src/modules/love/love.requests';

beforeEach(() => {
  vi.resetAllMocks();
  h.select.mockReturnValue(chain([]));
});

describe('declineLoveRequest — signal analytics best-effort', () => {
  it('émet love_request_declined après un refus réussi', async () => {
    h.select.mockReturnValueOnce(chain([{ id: 'm1' }]));
    h.swipe.mockResolvedValueOnce({ matched: false });
    await expect(declineLoveRequest('me', 'from')).resolves.toEqual({ matched: false });
    expect(h.swipe).toHaveBeenCalledWith('me', 'from', 'pass', 'request');
    expect(h.inc).toHaveBeenCalledWith({ outcome: 'declined' });
    expect(h.record).toHaveBeenCalledWith('me', 'love_request_declined', {});
  });

  it('n’émet rien si la requête est introuvable', async () => {
    await expect(declineLoveRequest('me', 'ghost')).rejects.toMatchObject({ code: 'LOVE_REQUEST_NOT_FOUND' });
    expect(h.swipe).not.toHaveBeenCalled();
    expect(h.record).not.toHaveBeenCalled();
  });
});
