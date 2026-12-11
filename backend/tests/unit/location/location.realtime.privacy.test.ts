import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';
import type { NearbyCandidate } from '../../../src/modules/location/location.nearby.filter';

/**
 * P0 (#114) : `location:nearby:update` ne doit jamais révéler la présence d'un émetteur
 * à quelqu'un qui ne peut pas le voir (blocage, audience, visibilité « nobody », fantôme).
 */

const h = vi.hoisted(() => ({ select: vi.fn(), emitToUser: vi.fn() }));

vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { select: h.select, update: vi.fn(), insert: vi.fn(), delete: vi.fn() }, schema };
});
vi.mock('../../../src/infrastructure/redis', () => ({ redis: { get: vi.fn(), set: vi.fn(), del: vi.fn() } }));
vi.mock('../../../src/infrastructure/websocket', () => ({ emitToUser: h.emitToUser }));
vi.mock('../../../src/modules/consent/consent.service', () => ({ viewableFieldsFor: vi.fn().mockResolvedValue(new Map()) }));
vi.mock('../../../src/config/env', async () => {
  const actual = await vi.importActual<typeof import('../../../src/config/env')>(
    '../../../src/config/env',
  );
  return { env: { ...actual.env, BETTER_AUTH_SECRET: 'unit-test-secret-unit-test-secret-32' } };
});

import { emitNearbyUpdateToVisibleNeighbors } from '../../../src/modules/location/location.service';

const VIEWER = 'viewer';
const EMITTER = 'emitter';

const emitter = (over: Partial<NearbyCandidate> = {}): NearbyCandidate => ({
  id: EMITTER,
  latitude: 6.37,
  longitude: 2.39,
  visibility: 'everyone',
  audienceMode: 'default',
  ghost: false,
  expiresAt: null,
  locationUpdatedAt: new Date(),
  ...over,
});

/**
 * Ordonne les requêtes : voisins, suivis mutuels, blocages, liste d'audience.
 * `friends` et `blocked` sont vus depuis l'émetteur ; une ligne suffit à établir la relation.
 */
function queue(
  friends: Array<{ fromUserId: string; toUserId: string }> = [],
  blocked: Array<{ blockerId: string; blockedId: string }> = [],
  listed: Array<{ memberId: string }> = [],
) {
  // Abonnements mutuels : deux selects (sortants puis entrants) au lieu d'un.
  const mutual = friends.map((f) => ({ id: f.fromUserId === EMITTER ? f.toUserId : f.fromUserId }));
  h.select
    .mockReturnValueOnce(chain([{ id: VIEWER, latitude: 6.4, longitude: 2.4 }]))
    .mockReturnValueOnce(chain(mutual))
    .mockReturnValueOnce(chain(mutual))
    .mockReturnValueOnce(chain(blocked));
  if (friends.length > 0) h.select.mockReturnValueOnce(chain([])); // amis d'amis
  h.select.mockReturnValueOnce(chain(listed));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('emitNearbyUpdateToVisibleNeighbors', () => {
  it('émet vers un voisin autorisé', async () => {
    queue([{ fromUserId: EMITTER, toUserId: VIEWER }]);
    await emitNearbyUpdateToVisibleNeighbors(EMITTER, emitter());
    expect(h.emitToUser).toHaveBeenCalledTimes(1);
    expect(h.emitToUser).toHaveBeenCalledWith(VIEWER, 'location:nearby:update', { userId: EMITTER, action: 'refresh' });
  });

  it('n\'émet pas vers une personne ayant bloqué l\'émetteur', async () => {
    queue([], [{ blockerId: VIEWER, blockedId: EMITTER }]);
    await emitNearbyUpdateToVisibleNeighbors(EMITTER, emitter());
    expect(h.emitToUser).not.toHaveBeenCalled();
  });

  it('n\'émet pas si la position de l\'émetteur est périmée', async () => {
    queue([{ fromUserId: EMITTER, toUserId: VIEWER }]);
    await emitNearbyUpdateToVisibleNeighbors(EMITTER, emitter({ locationUpdatedAt: new Date(Date.now() - 5 * 60 * 1000 - 1) }));
    expect(h.emitToUser).not.toHaveBeenCalled();
  });

  it('n\'émet pas en visibilité « nobody »', async () => {
    queue([{ fromUserId: EMITTER, toUserId: VIEWER }]);
    await emitNearbyUpdateToVisibleNeighbors(EMITTER, emitter({ visibility: 'nobody' }));
    expect(h.emitToUser).not.toHaveBeenCalled();
  });

  it('n\'émet pas en mode fantôme', async () => {
    queue([{ fromUserId: EMITTER, toUserId: VIEWER }]);
    await emitNearbyUpdateToVisibleNeighbors(EMITTER, emitter({ ghost: true }));
    expect(h.emitToUser).not.toHaveBeenCalled();
  });

  it('n\'émet pas hors audience « selected »', async () => {
    queue([{ fromUserId: EMITTER, toUserId: VIEWER }], [], []);
    await emitNearbyUpdateToVisibleNeighbors(EMITTER, emitter({ audienceMode: 'selected' }));
    expect(h.emitToUser).not.toHaveBeenCalled();
  });

  it('émet en audience « selected » quand le destinataire est listé', async () => {
    queue([{ fromUserId: EMITTER, toUserId: VIEWER }], [], [{ memberId: VIEWER }]);
    await emitNearbyUpdateToVisibleNeighbors(EMITTER, emitter({ audienceMode: 'selected' }));
    expect(h.emitToUser).toHaveBeenCalledTimes(1);
  });
});
