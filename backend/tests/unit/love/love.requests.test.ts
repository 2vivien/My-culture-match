import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

const h = vi.hoisted(() => ({
  select: vi.fn(), swipe: vi.fn(), inc: vi.fn(), record: vi.fn(),
  transaction: vi.fn(), txSelect: vi.fn(), txDelete: vi.fn(), txExecute: vi.fn(() => Promise.resolve()),
  srem: vi.fn(), del: vi.fn(), emit: vi.fn(), assertAdult: vi.fn(), isBlocked: vi.fn(),
  viewable: vi.fn(), computeAge: vi.fn(), mask: vi.fn(), blockedList: vi.fn(),
}));
vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { select: h.select, transaction: h.transaction }, schema };
});
vi.mock('../../../src/infrastructure/monitoring/metrics', () => ({ loveRequestsTotal: { inc: h.inc } }));
vi.mock('../../../src/modules/love/love.swipe', () => ({
  swipe: h.swipe, isBlockedBetween: h.isBlocked,
  pairLock: (a: string, b: string) => `love:pair:${[a, b].sort().join(':')}`,
  swipedKey: (u: string) => `love:swiped:${u}`,
}));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: { srem: h.srem, del: h.del } }));
vi.mock('../../../src/infrastructure/websocket', () => ({ emitToUser: h.emit }));
vi.mock('../../../src/modules/love/love.admissibility', () => ({ assertLoveAdultUser: h.assertAdult }));
vi.mock('../../../src/modules/analytics/product-events.service', () => ({ recordProductEvent: h.record }));
vi.mock('../../../src/modules/consent/consent.service', () => ({
  canLikeForLoveBatch: vi.fn(), viewableFieldsFor: h.viewable,
}));
vi.mock('../../../src/modules/love/legacy/love-legacy.shared', () => ({ blockedIds: h.blockedList }));
vi.mock('../../../src/modules/love/love.rules', () => ({ computeAge: h.computeAge, maskForViewer: h.mask }));

import { cancelOutgoingLoveRequest, declineLoveRequest, getOutgoingLoveRequests } from '../../../src/modules/love/love.requests';

beforeEach(() => {
  vi.resetAllMocks();
  h.select.mockReturnValue(chain([]));
  h.isBlocked.mockResolvedValue(false);
  h.assertAdult.mockResolvedValue(undefined);
  h.srem.mockResolvedValue(1);
  h.del.mockResolvedValue(1);
  h.txSelect.mockReturnValue(chain([]));
  h.txDelete.mockReturnValue(chain([]));
  h.transaction.mockImplementation(async (cb: (tx: unknown) => Promise<void>) =>
    cb({ execute: h.txExecute, select: h.txSelect, delete: h.txDelete }));
  h.viewable.mockResolvedValue(new Map());
  h.computeAge.mockReturnValue(30);
  h.mask.mockImplementation((u: unknown) => u);
  h.blockedList.mockResolvedValue([]);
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

describe('getOutgoingLoveRequests — demandes envoyées en attente (#335)', () => {
  it('liste les demandes envoyées non répondues avec sentAt', async () => {
    h.select
      .mockReturnValueOnce(chain([{ toId: 'to', matchScore: 88, createdAt: new Date('2026-12-01T00:00:00.000Z') }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ id: 'to', name: 'T', username: 't', avatar: null, avatarSeed: null, glow: null, bio: null, country: 'FR', location: null, birthdate: new Date() }]));
    const out = await getOutgoingLoveRequests('me');
    expect(out.requests).toHaveLength(1);
    expect(out.requests[0]).toMatchObject({ userId: 'to', matchScore: 88, sentAt: '2026-12-01T00:00:00.000Z' });
  });

  it('exclut les demandes déjà répondues par le destinataire', async () => {
    h.select
      .mockReturnValueOnce(chain([{ toId: 'to', matchScore: 88, createdAt: new Date() }]))
      .mockReturnValueOnce(chain([{ fromId: 'to' }]));
    await expect(getOutgoingLoveRequests('me')).resolves.toEqual({ requests: [] });
  });

  it('vide quand aucune demande envoyée', async () => {
    await expect(getOutgoingLoveRequests('me')).resolves.toEqual({ requests: [] });
  });
});

describe('cancelOutgoingLoveRequest — annulation expéditeur (#335)', () => {
  it('annule une requête en attente : ligne, notification, caches, temps réel, métrique, événement', async () => {
    h.txSelect.mockReturnValueOnce(chain([{ id: 'm1' }])).mockReturnValueOnce(chain([]));
    await expect(cancelOutgoingLoveRequest('me', 'to')).resolves.toEqual({ cancelled: true });
    expect(h.assertAdult).toHaveBeenCalledWith('me');
    expect(h.isBlocked).toHaveBeenCalledWith('me', 'to');
    expect(h.txDelete).toHaveBeenCalledTimes(2);
    expect(h.srem).toHaveBeenCalledWith('love:swiped:me', 'to');
    expect(h.del).toHaveBeenCalledWith('love:candidates:me', 'love:candidates:to');
    expect(h.emit).toHaveBeenCalledWith('to', 'love:like:cancelled', { userId: 'me' });
    expect(h.inc).toHaveBeenCalledWith({ outcome: 'cancelled' });
    expect(h.record).toHaveBeenCalledWith('me', 'love_request_cancelled', {});
  });

  it('404 sans effet si la requête n’existe plus (acceptée, refusée, expirée ou déjà annulée)', async () => {
    h.txSelect.mockReturnValueOnce(chain([]));
    await expect(cancelOutgoingLoveRequest('me', 'ghost')).rejects.toMatchObject({ code: 'LOVE_REQUEST_NOT_FOUND' });
    expect(h.txDelete).not.toHaveBeenCalled();
    expect(h.srem).not.toHaveBeenCalled();
    expect(h.emit).not.toHaveBeenCalled();
    expect(h.record).not.toHaveBeenCalled();
  });

  it('404 sans suppression si une ligne réciproque existe (requête déjà répondue)', async () => {
    h.txSelect.mockReturnValueOnce(chain([{ id: 'm1' }])).mockReturnValueOnce(chain([{ id: 'r1' }]));
    await expect(cancelOutgoingLoveRequest('me', 'to')).rejects.toMatchObject({ code: 'LOVE_REQUEST_NOT_FOUND' });
    expect(h.txDelete).not.toHaveBeenCalled();
    expect(h.record).not.toHaveBeenCalled();
  });

  it('refuse soi-même sans toucher la base', async () => {
    await expect(cancelOutgoingLoveRequest('me', 'me')).rejects.toMatchObject({ code: 'SELF_REQUEST' });
    expect(h.transaction).not.toHaveBeenCalled();
  });

  it('refuse si un blocage existe entre les deux', async () => {
    h.isBlocked.mockResolvedValue(true);
    await expect(cancelOutgoingLoveRequest('me', 'to')).rejects.toMatchObject({ code: 'BLOCKED' });
    expect(h.transaction).not.toHaveBeenCalled();
    expect(h.record).not.toHaveBeenCalled();
  });
});
