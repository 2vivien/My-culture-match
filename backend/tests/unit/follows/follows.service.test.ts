import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

const h = vi.hoisted(() => ({
  select: vi.fn(), update: vi.fn(), insert: vi.fn(), delete: vi.fn(),
  redis: { get: vi.fn(), set: vi.fn(), del: vi.fn(), zrem: vi.fn(), multi: vi.fn() },
  addFollower: vi.fn(), removeFollower: vi.fn(),
  createNotification: vi.fn(), emitToUser: vi.fn(),
}));
vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  const dbMock: Record<string, unknown> = { select: h.select, update: h.update, insert: h.insert, delete: h.delete };
  dbMock.transaction = async (cb: (tx: unknown) => unknown) => cb(dbMock);
  return { db: dbMock, schema };
});
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/modules/feed/fanout', () => ({
  addFollower: h.addFollower, removeFollower: h.removeFollower, followingKey: (id: string) => `feed:following:${id}`,
}));
vi.mock('../../../src/modules/notifications/notifications.service', () => ({ createNotification: h.createNotification }));
vi.mock('../../../src/infrastructure/websocket', () => ({ emitToUser: h.emitToUser }));

import {
  acceptFollowRequest,
  blockFollowUser,
  declineFollowRequest,
  dismissFollowSuggestion,
  formatSuggestionReason,
  getFollowRequests,
  setAccountPrivacy,
  suggestionScore,
} from '../../../src/modules/users/users.service';

beforeEach(() => {
  vi.resetAllMocks();
  h.update.mockReturnValue(chain(undefined));
  h.insert.mockReturnValue(chain(undefined));
  h.delete.mockReturnValue(chain([]));
  h.select.mockReturnValue(chain([]));
  h.createNotification.mockResolvedValue(undefined);
  h.addFollower.mockResolvedValue(undefined);
  h.removeFollower.mockResolvedValue(undefined);
});

describe('libellés et score de suggestion', () => {
  it('formate la raison avec les amis en commun', () => {
    expect(formatSuggestionReason('kofi', 1)).toBe('Suivi(e) par @kofi');
    expect(formatSuggestionReason('kofi', 4)).toBe('Suivi(e) par @kofi et 3 autres');
  });

  it('retombe sur « Nouveau sur l’app » sans ami en commun', () => {
    expect(formatSuggestionReason(null, 0)).toBe('Nouveau sur l’app');
  });

  it('classe les amis en commun avant la popularité', () => {
    expect(suggestionScore(1, 0)).toBeGreaterThan(suggestionScore(0, 9999));
    expect(suggestionScore(2, 5)).toBeGreaterThan(suggestionScore(1, 500));
  });
});

describe('acceptFollowRequest', () => {
  it('passe la demande en ACCEPTED, incrémente les compteurs et notifie', async () => {
    h.update.mockReturnValueOnce(chain([{ followerId: 'r1' }]));
    await expect(acceptFollowRequest('me', 'r1')).resolves.toEqual({ success: true });
    expect(h.update).toHaveBeenCalledTimes(3); // statut + 2 compteurs
    expect(h.addFollower).toHaveBeenCalledWith('me', 'r1');
    expect(h.createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'r1', actorId: 'me', action: 'accept' }));
    expect(h.redis.del).toHaveBeenCalledWith('user:r1');
    expect(h.redis.del).toHaveBeenCalledWith('user:me');
  });

  it('rejette une demande introuvable sans toucher aux compteurs', async () => {
    h.update.mockReturnValueOnce(chain([]));
    await expect(acceptFollowRequest('me', 'ghost')).rejects.toMatchObject({ status: 404, code: 'FOLLOW_REQUEST_NOT_FOUND' });
    expect(h.update).toHaveBeenCalledTimes(1);
    expect(h.createNotification).not.toHaveBeenCalled();
  });
});

describe('declineFollowRequest', () => {
  it('supprime la demande sans notification', async () => {
    h.delete.mockReturnValueOnce(chain([{ followerId: 'r1' }]));
    await expect(declineFollowRequest('me', 'r1')).resolves.toEqual({ success: true });
    expect(h.createNotification).not.toHaveBeenCalled();
  });

  it('rejette une demande déjà traitée', async () => {
    await expect(declineFollowRequest('me', 'ghost')).rejects.toMatchObject({ code: 'FOLLOW_REQUEST_NOT_FOUND' });
  });
});

describe('setAccountPrivacy', () => {
  it('approuve toutes les demandes en attente au passage en public', async () => {
    h.select.mockReturnValueOnce(chain([{ followerId: 'r1' }, { followerId: 'r2' }]));
    await expect(setAccountPrivacy('me', false)).resolves.toEqual({ isPrivate: false, promoted: 2 });
    // 1 mise à jour du flag + 1 passage PENDING → ACCEPTED + 4 compteurs.
    expect(h.update).toHaveBeenCalledTimes(6);
    expect(h.createNotification).toHaveBeenCalledTimes(2);
  });

  it('ne promouvait rien quand le compte reste privé', async () => {
    await expect(setAccountPrivacy('me', true)).resolves.toEqual({ isPrivate: true, promoted: 0 });
    expect(h.update).toHaveBeenCalledTimes(1);
    expect(h.createNotification).not.toHaveBeenCalled();
  });
});

describe('blockFollowUser', () => {
  it('efface les relations dans les deux sens et décrémente uniquement les ACCEPTED', async () => {
    h.delete
      .mockReturnValueOnce(chain([{ status: 'ACCEPTED' }]))
      .mockReturnValueOnce(chain([{ status: 'PENDING' }]));
    await expect(blockFollowUser('me', 'other')).resolves.toEqual({ success: true });
    expect(h.insert).toHaveBeenCalledTimes(1);
    expect(h.delete).toHaveBeenCalledTimes(2);
    expect(h.update).toHaveBeenCalledTimes(2);
    expect(h.removeFollower).toHaveBeenCalledWith('me', 'other');
    expect(h.removeFollower).toHaveBeenCalledWith('other', 'me');
  });

  it('refuse de se bloquer soi-même', async () => {
    await expect(blockFollowUser('me', 'me')).rejects.toMatchObject({ code: 'SELF_BLOCK' });
  });
});

describe('dismissFollowSuggestion', () => {
  it('insère la suggestion masquée en ignorant les doublons', async () => {
    const ins = chain(undefined);
    h.insert.mockReturnValue(ins);
    await expect(dismissFollowSuggestion('me', 'other')).resolves.toEqual({ success: true });
    expect(ins.calls).toContain('onConflictDoNothing');
  });
});

describe('getFollowRequests', () => {
  it('renvoie une liste vide sans requête supplementaire', async () => {
    await expect(getFollowRequests('me')).resolves.toEqual({ requests: [], count: 0, avatars: [] });
  });
});
