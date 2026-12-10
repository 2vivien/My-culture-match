import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

const h = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { select: h.select }, schema };
});
vi.mock('../../../src/modules/users/users.service', () => ({
  haversineKm: (a1: number, b1: number, a2: number, b2: number) => (a1 === a2 && b1 === b2 ? 0 : 100),
}));

import { discoverableFieldsFor } from '../../../src/modules/consent/consent.service';

type Settings = { userId: string } & Record<string, string>;
const BASE = {
  discoveryVisibility: 'everyone', requestVisibility: 'everyone', profileVisibility: 'everyone',
  photosVisibility: 'everyone', countryVisibility: 'everyone', relationshipStatusVisibility: 'everyone',
};
const settings = (userId: string, values: Record<string, string>): Settings => ({ userId, ...BASE, ...values });
const position = (id: string, latitude: number | null, longitude: number | null) => ({ id, latitude, longitude });

/** Fournit les résultats des selects dans leur ordre d'exécution (4 relations + blocks + bans). */
function mockSelects(results: unknown[][]): void {
  for (const result of results) h.select.mockReturnValueOnce(chain(result));
}
const baseSelects = (targetIds: string[]) => [
  [], [{ id: 'me' }], [], [position('me', 0, 0), ...targetIds.map((id) => position(id, 10, 10))],
  [], [],
];

beforeEach(() => vi.resetAllMocks());

describe('discoverableFieldsFor', () => {
  it('autorise les défauts et l’accès à son propre profil', async () => {
    mockSelects(baseSelects(['u1']));
    const result = await discoverableFieldsFor('me', ['me', 'u1']);
    expect(result.get('me')).toMatchObject({ profile: true, photos: true, country: true, relationshipStatus: true, discoverable: true, requestable: true });
    expect(result.get('u1')).toMatchObject({ profile: true, photos: true, country: true, relationshipStatus: true, discoverable: true, requestable: true });
  });

  it('garde un nombre fixe de requêtes quel que soit le nombre de cibles', async () => {
    const ids = ['u1', 'u2', 'u3', 'u4'];
    mockSelects(baseSelects(ids));
    await discoverableFieldsFor('me', ids);
    expect(h.select).toHaveBeenCalledTimes(6);
  });

  it('applique discovery, request et profileVisibility séparément', async () => {
    mockSelects([
      [
        settings('hidden', { discoveryVisibility: 'nobody' }),
        settings('noRequest', { requestVisibility: 'nobody' }),
        settings('noProfile', { profileVisibility: 'nobody', countryVisibility: 'nobody' }),
      ],
      [{ id: 'me' }], [], [position('me', 0, 0), position('hidden', 10, 10), position('noRequest', 10, 10), position('noProfile', 10, 10)],
      [], [],
    ]);
    const result = await discoverableFieldsFor('me', ['hidden', 'noRequest', 'noProfile']);
    expect(result.get('hidden')).toMatchObject({ discoverable: false, requestable: false });
    expect(result.get('noRequest')).toMatchObject({ discoverable: true, requestable: false });
    expect(result.get('noProfile')).toMatchObject({ discoverable: true, requestable: true, profile: false, country: false });
  });

  it('exclut les blocages dans les deux sens et les comptes bannis', async () => {
    mockSelects([
      [], [], [],
      [position('me', 0, 0), position('b1', 10, 10), position('b2', 10, 10), position('banned', 10, 10)],
      [{ blockerId: 'me', blockedId: 'b1' }, { blockerId: 'b2', blockedId: 'me' }],
      [{ id: 'banned' }, { id: 'me' }],
    ]);
    const result = await discoverableFieldsFor('me', ['b1', 'b2', 'banned']);
    expect(result.get('b1')?.discoverable).toBe(false);
    expect(result.get('b2')?.discoverable).toBe(false);
    expect(result.get('banned')?.discoverable).toBe(false);
  });

  it('reconnaît amis, amis d’amis et personnes proches', async () => {
    mockSelects([
      [
        settings('friend', { discoveryVisibility: 'friends' }),
        settings('fof', { discoveryVisibility: 'friends_of_friends' }),
        settings('nearby', { discoveryVisibility: 'nearby' }),
      ],
      [{ id: 'friend' }], [{ id: 'friend' }],
      [position('me', 0, 0), position('friend', 10, 10), position('fof', 10, 10), position('nearby', 0, 0)],
      [], [], [{ followingId: 'fof' }],
    ]);
    const result = await discoverableFieldsFor('me', ['friend', 'fof', 'nearby']);
    expect(result.get('friend')?.discoverable).toBe(true);
    expect(result.get('fof')?.discoverable).toBe(true);
    expect(result.get('nearby')?.discoverable).toBe(true);
  });
});
