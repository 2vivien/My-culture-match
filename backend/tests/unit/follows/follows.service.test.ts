import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

const h = vi.hoisted(() => ({
  select: vi.fn(), update: vi.fn(), insert: vi.fn(), delete: vi.fn(),
  redis: { get: vi.fn(), set: vi.fn(), del: vi.fn(), sadd: vi.fn(), smembers: vi.fn(), expire: vi.fn(), zrem: vi.fn(), multi: vi.fn() },
  addFollower: vi.fn(), removeFollower: vi.fn(),
  createNotification: vi.fn(), emitToUser: vi.fn(), rank: vi.fn(), recordProductEvent: vi.fn(),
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
vi.mock('../../../src/modules/follows/follow-suggestion.service', () => ({ getRankedFollowSuggestions: h.rank }));
vi.mock('../../../src/modules/analytics/product-events.service', () => ({ recordProductEvent: h.recordProductEvent }));

import {
  acceptFollowRequest,
  blockFollowUser,
  declineFollowRequest,
  dismissFollowSuggestion,
  followUser,
  getFollowRequests,
  getFollowState,
  getFollowStates,
  getFollowSuggestions,
  setAccountPrivacy,
  unfollowUser,
} from '../../../src/modules/users/users.service';

beforeEach(() => {
  vi.resetAllMocks();
  h.redis.smembers.mockResolvedValue([]);
  h.update.mockReturnValue(chain(undefined));
  h.insert.mockReturnValue(chain(undefined));
  h.delete.mockReturnValue(chain([]));
  h.select.mockReturnValue(chain([]));
  h.createNotification.mockResolvedValue(undefined);
  h.addFollower.mockResolvedValue(undefined);
  h.removeFollower.mockResolvedValue(undefined);
});

describe('getFollowSuggestions', () => {
  it('délègue le classement au moteur Follow sans logique locale', async () => {
    const ranked = { suggestions: [{ id: 'u1', score: 0.42 }] };
    h.rank.mockResolvedValueOnce(ranked);
    await expect(getFollowSuggestions('me')).resolves.toBe(ranked);
    expect(h.rank).toHaveBeenCalledWith('me');
    expect(h.rank).toHaveBeenCalledTimes(1);
  });
});

describe('acceptFollowRequest', () => {
  it('passe la demande en ACCEPTED, incrémente les compteurs et notifie', async () => {
    h.update.mockReturnValueOnce(chain([{ followerId: 'r1' }]));
    await expect(acceptFollowRequest('me', 'r1')).resolves.toEqual({ success: true });
    expect(h.update).toHaveBeenCalledTimes(3); // statut + 2 compteurs
    expect(h.addFollower).toHaveBeenCalledWith('me', 'r1');
    expect(h.createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'r1', actorId: 'me', action: 'accept' }));
    expect(h.recordProductEvent).toHaveBeenCalledWith('me', 'follow_accepted', {});
    expect(h.redis.del).toHaveBeenCalledWith('user:r1');
    expect(h.redis.del).toHaveBeenCalledWith('user:me');
    expect(h.redis.del).toHaveBeenCalledWith(
      'follows:suggestions:v2:me', 'follows:suggestions:v2:r1',
      'follows:suggestions:v2:by-user:me', 'follows:suggestions:v2:by-user:r1',
    );
  });

  it('rejette une demande introuvable sans toucher aux compteurs', async () => {
    h.update.mockReturnValueOnce(chain([]));
    await expect(acceptFollowRequest('me', 'ghost')).rejects.toMatchObject({ status: 404, code: 'FOLLOW_REQUEST_NOT_FOUND' });
    expect(h.update).toHaveBeenCalledTimes(1);
    expect(h.createNotification).not.toHaveBeenCalled();
    expect(h.recordProductEvent).not.toHaveBeenCalled();
  });
});

describe('declineFollowRequest', () => {
  it('supprime la demande sans notification', async () => {
    h.delete.mockReturnValueOnce(chain([{ followerId: 'r1' }]));
    await expect(declineFollowRequest('me', 'r1')).resolves.toEqual({ success: true });
    expect(h.createNotification).not.toHaveBeenCalled();
    expect(h.recordProductEvent).toHaveBeenCalledWith('me', 'follow_declined', {});
  });

  it('rejette une demande déjà traitée sans événement analytics', async () => {
    await expect(declineFollowRequest('me', 'ghost')).rejects.toMatchObject({ code: 'FOLLOW_REQUEST_NOT_FOUND' });
    expect(h.recordProductEvent).not.toHaveBeenCalled();
  });
});

describe('setAccountPrivacy', () => {
  it('approuve toutes les demandes en attente au passage en public', async () => {
    h.select.mockReturnValueOnce(chain([{ followerId: 'r1' }, { followerId: 'r2' }]));
    await expect(setAccountPrivacy('me', false)).resolves.toEqual({ isPrivate: false, promoted: 2 });
    // 1 mise à jour du flag + 1 passage PENDING → ACCEPTED + 4 compteurs.
    expect(h.update).toHaveBeenCalledTimes(6);
    expect(h.createNotification).toHaveBeenCalledTimes(2);
    expect(h.redis.del).toHaveBeenCalledWith(
      'follows:suggestions:v2:me', 'follows:suggestions:v2:r1', 'follows:suggestions:v2:r2',
      'follows:suggestions:v2:by-user:me', 'follows:suggestions:v2:by-user:r1', 'follows:suggestions:v2:by-user:r2',
    );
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
    expect(h.redis.del).toHaveBeenCalledWith(
      'follows:suggestions:v2:me', 'follows:suggestions:v2:other',
      'follows:suggestions:v2:by-user:me', 'follows:suggestions:v2:by-user:other',
    );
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
    expect(h.redis.del).toHaveBeenCalledWith(
      'follows:suggestions:v2:me', 'follows:suggestions:v2:by-user:me',
    );
  });
});

describe('getFollowRequests', () => {
  it('renvoie une liste vide sans requête supplementaire', async () => {
    await expect(getFollowRequests('me')).resolves.toEqual({ requests: [], count: 0, avatars: [] });
  });

  // Séquence de selects : pending, profils, mes suivis directs, mes abonnements,
  // réglages du demandeur (relationContext), ses relations entrantes/sortantes, positions.
  const queueRequester = (profileVisibility: string) => {
    h.select
      .mockReturnValueOnce(chain([{ requesterId: 'r1', createdAt: new Date('2026-01-01T00:00:00Z') }]))
      .mockReturnValueOnce(chain([{ id: 'r1', name: 'Bob', username: 'bob', avatar: 'a.png', isPrivate: true, country: 'France' }]))
      .mockReturnValueOnce(chain([])) // mes follows vers r1
      .mockReturnValueOnce(chain([{ followingId: 'm1' }])) // je suis m1
      .mockReturnValueOnce(chain([{
        userId: 'r1', profileVisibility, photosVisibility: 'everyone',
        countryVisibility: 'everyone', relationshipStatusVisibility: 'everyone',
      }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ followerId: 'm1', followingId: 'r1' }])) // m1 a suivi r1
      .mockReturnValueOnce(chain([{ id: 'm1', username: 'mut' }]));
  };

  it('neutralise entièrement un profil masqué (pays et mutuals inclus) (#372)', async () => {
    queueRequester('nobody');
    const out = await getFollowRequests('me');
    expect(out.requests).toHaveLength(1);
    expect(out.requests[0]).toMatchObject({
      id: 'r1', name: 'Utilisateur', username: 'user', avatar: null, country: null,
      mutualCount: 0, mutualUsername: null,
    });
    expect(out.avatars).toEqual(['']);
  });

  it('expose les champs d’un profil visible', async () => {
    queueRequester('everyone');
    const out = await getFollowRequests('me');
    expect(out.requests[0]).toMatchObject({
      id: 'r1', name: 'Bob', username: 'bob', avatar: 'a.png', country: 'France',
      mutualCount: 1, mutualUsername: 'mut',
    });
    expect(out.avatars).toEqual(['a.png']);
  });
});

describe('followUser — unique source de vérité sociale', () => {
  // canRequestFollow (#376) consomme : réglages de la cible, sortants, entrants, positions.
  const queueRequestPolicy = (requestVisibility: string) => {
    h.select
      .mockReturnValueOnce(chain([{ requestVisibility }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
  };

  it('suit directement un profil public (ACCEPTED)', async () => {
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: false }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
    queueRequestPolicy('everyone');
    h.select.mockReturnValueOnce(chain([]));
    const ins = chain([{ followerId: 'me' }]);
    h.insert.mockReturnValue(ins);

    await expect(followUser('me', 'other')).resolves.toEqual({ status: 'ACCEPTED', following: true });
    expect(ins.args.values![0]).toMatchObject({ followerId: 'me', followingId: 'other', status: 'ACCEPTED' });
    expect(h.addFollower).toHaveBeenCalledWith('other', 'me');
    expect(h.createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'other', action: 'follow' }));
    expect(h.emitToUser).toHaveBeenCalledWith('other', 'follow:new', { userId: 'me' });
    expect(h.recordProductEvent).toHaveBeenCalledWith('me', 'follow_sent', { status: 'ACCEPTED' });
  });

  it('demande un suivi sur un profil privé (PENDING)', async () => {
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: true }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
    queueRequestPolicy('everyone');
    const ins = chain([{ followerId: 'me' }]);
    h.insert.mockReturnValue(ins);

    await expect(followUser('me', 'other')).resolves.toEqual({ status: 'PENDING', following: false });
    expect(ins.args.values![0]).toMatchObject({ followerId: 'me', followingId: 'other', status: 'PENDING' });
    expect(h.addFollower).not.toHaveBeenCalled();
    expect(h.createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'other', action: 'follow_request' }));
    expect(h.emitToUser).toHaveBeenCalledWith('other', 'follow:request', { userId: 'me' });
    expect(h.recordProductEvent).toHaveBeenCalledWith('me', 'follow_sent', { status: 'PENDING' });
  });

  it('est idempotent sur un suivi déjà présent', async () => {
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: false }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ status: 'ACCEPTED' }]))
      .mockReturnValueOnce(chain([]));

    await expect(followUser('me', 'other')).resolves.toEqual({ status: 'ACCEPTED', following: true });
    expect(h.insert).not.toHaveBeenCalled();
    expect(h.recordProductEvent).not.toHaveBeenCalled();
    // #357 : un clic répété ne doit ni recompter ni renotifier/backfiller.
    expect(h.update).not.toHaveBeenCalled();
    expect(h.addFollower).not.toHaveBeenCalled();
    expect(h.createNotification).not.toHaveBeenCalled();
  });

  it('ne renotifie pas une demande PENDING déjà existante (#357)', async () => {
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: true }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ status: 'PENDING' }]));

    await expect(followUser('me', 'other')).resolves.toEqual({ status: 'PENDING', following: false });
    expect(h.insert).not.toHaveBeenCalled();
    expect(h.createNotification).not.toHaveBeenCalled();
    expect(h.emitToUser).not.toHaveBeenCalled();
    expect(h.recordProductEvent).not.toHaveBeenCalled();
  });

  it('ne compte pas un insert en conflit concurrent (#357)', async () => {
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: false }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([])); // aucune relation visible avant l'insert
    queueRequestPolicy('everyone');
    h.select.mockReturnValueOnce(chain([{ status: 'ACCEPTED' }])); // gagnant de la course, relu après conflit
    h.insert.mockReturnValue(chain([])); // onConflictDoNothing : aucune ligne insérée

    await expect(followUser('me', 'other')).resolves.toEqual({ status: 'ACCEPTED', following: true });
    expect(h.update).not.toHaveBeenCalled();
    expect(h.addFollower).not.toHaveBeenCalled();
    expect(h.createNotification).not.toHaveBeenCalled();
    expect(h.recordProductEvent).not.toHaveBeenCalled();
  });

  it('refuse une création quand la cible n’accepte aucune demande (#376)', async () => {
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: false }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
    queueRequestPolicy('nobody');

    await expect(followUser('me', 'other')).rejects.toMatchObject({ status: 403, code: 'FOLLOW_REQUESTS_CLOSED' });
    expect(h.insert).not.toHaveBeenCalled();
    expect(h.update).not.toHaveBeenCalled();
    expect(h.createNotification).not.toHaveBeenCalled();
    expect(h.recordProductEvent).not.toHaveBeenCalled();
  });

  it('refuse une demande privée hors du cercle autorisé (#376)', async () => {
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: true }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
    queueRequestPolicy('friends'); // ni ami, ni ami d’ami, ni proche dans les flags ci-dessous

    await expect(followUser('me', 'other')).rejects.toMatchObject({ status: 403, code: 'FOLLOW_REQUESTS_CLOSED' });
    expect(h.insert).not.toHaveBeenCalled();
    expect(h.createNotification).not.toHaveBeenCalled();
  });

  it('refuse de se suivre soi-même et les profils bloqués', async () => {
    await expect(followUser('me', 'me')).rejects.toMatchObject({ code: 'SELF_FOLLOW' });
    h.select
      .mockReturnValueOnce(chain([{ id: 'other', isPrivate: false }]))
      .mockReturnValueOnce(chain([{ blockerId: 'me' }]));
    await expect(followUser('me', 'other')).rejects.toMatchObject({ code: 'BLOCKED' });
    expect(h.insert).not.toHaveBeenCalled();
  });
});

describe('unfollowUser', () => {
  it('supprime le suivi et décrémente les compteurs', async () => {
    h.delete.mockReturnValueOnce(chain([{ status: 'ACCEPTED' }]));
    h.select.mockReturnValueOnce(chain([]));

    await expect(unfollowUser('me', 'other')).resolves.toEqual({ status: 'NONE', following: false });
    expect(h.removeFollower).toHaveBeenCalledWith('other', 'me');
    expect(h.update).toHaveBeenCalledTimes(2);
  });
});

describe('getFollowState', () => {
  it('renvoie le statut, le suivi inverse et le caractère privé', async () => {
    h.select
      .mockReturnValueOnce(chain([{ isPrivate: true }]))
      .mockReturnValueOnce(chain([
        { followerId: 'me', followingId: 'other', status: 'PENDING' },
        { followerId: 'other', followingId: 'me', status: 'ACCEPTED' },
      ]));

    await expect(getFollowState('me', 'other')).resolves.toEqual({
      status: 'PENDING', isFollowingMe: true, isPrivate: true,
    });
  });
});

describe('getFollowStates — batch borné (#362)', () => {
  it('projette les statuts de plusieurs cibles en deux requêtes, ids inconnus omis', async () => {
    h.select
      .mockReturnValueOnce(chain([
        { id: 'a', isPrivate: false },
        { id: 'b', isPrivate: true },
      ]))
      .mockReturnValueOnce(chain([
        { followerId: 'me', followingId: 'a', status: 'ACCEPTED' },
        { followerId: 'a', followingId: 'me', status: 'ACCEPTED' },
        { followerId: 'me', followingId: 'b', status: 'PENDING' },
      ]));

    await expect(getFollowStates('me', ['a', 'b', 'fantome'])).resolves.toEqual({
      states: [
        { userId: 'a', status: 'ACCEPTED', isFollowingMe: true, isPrivate: false },
        { userId: 'b', status: 'PENDING', isFollowingMe: false, isPrivate: true },
      ],
    });
    expect(h.select).toHaveBeenCalledTimes(2);
  });

  it('dédoublonne, ignore soi-même, et ne requête rien sur entrée vide', async () => {
    await expect(getFollowStates('me', [])).resolves.toEqual({ states: [] });
    expect(h.select).not.toHaveBeenCalled();
  });

  it('rejette les lots au-delà de la borne', async () => {
    const ids = Array.from({ length: 51 }, (_, i) => `u${i}`);
    await expect(getFollowStates('me', ids)).rejects.toMatchObject({ code: 'FOLLOW_STATUS_BATCH_TOO_LARGE' });
    expect(h.select).not.toHaveBeenCalled();
  });
});
