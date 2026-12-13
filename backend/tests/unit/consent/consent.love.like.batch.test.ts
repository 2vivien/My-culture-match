import { describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
type Predicate = (row: Row) => boolean;

// Opérateurs drizzle réduits à des prédicats sur des lignes mémoire : le même jeu de données
// alimente la version séquentielle et la version batchée, sans base de données.
vi.mock('drizzle-orm', () => ({
  and: (...predicates: Predicate[]) => (row: Row): boolean => predicates.every((p) => p(row)),
  or: (...predicates: Predicate[]) => (row: Row): boolean => predicates.some((p) => p(row)),
  eq: (column: string, value: unknown) => (row: Row): boolean => row[column] === value,
  inArray: (column: string, values: readonly unknown[]) => (row: Row): boolean => values.includes(row[column]),
  isNotNull: (column: string) => (row: Row): boolean => row[column] !== null && row[column] !== undefined,
}));

// vi.hoisted : les fabriques de vi.mock s'exécutent avant le corps du fichier de test.
const fake = vi.hoisted(() => ({
  data: { users: [] as Row[], consentSettings: [] as Row[], follows: [] as Row[], blocks: [] as Row[] },
  columns: {
    users: ['id', 'bannedAt', 'latitude', 'longitude', 'birthdate', 'isPrivate'],
    consentSettings: ['userId', 'loveEnabled', 'loveProposalEnabled', 'loveLikeVisibility', 'id', 'createdAt', 'updatedAt',
      'discoveryVisibility', 'requestVisibility', 'contactVisibility', 'profileVisibility', 'photosVisibility',
      'countryVisibility', 'relationshipStatusVisibility'],
    follows: ['followerId', 'followingId', 'status'],
    blocks: ['blockerId', 'blockedId'],
  },
  tableMarker: Symbol('table'),
}));
type Table = keyof typeof fake.columns;

vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, {
    get: (_target, table: string) => {
      const columns: Record<string | symbol, unknown> = Object.fromEntries(
        (fake.columns[table as Table] ?? []).map((column) => [column, column]),
      );
      Object.defineProperty(columns, fake.tableMarker, { value: table, enumerable: false });
      return columns;
    },
  });
  const select = (projection?: Record<string, string>) => {
    let table = '';
    let predicate: Predicate = () => true;
    const query = {
      from(source: Record<string | symbol, unknown>) { table = source[fake.tableMarker] as string; return query; },
      where(next: Predicate) { predicate = next; return query; },
      limit() { return query; },
      then(resolve: (rows: Row[]) => unknown, reject: (error: unknown) => unknown) {
        const rows = (fake.data[table as Table] ?? []).filter(predicate);
        const projected = projection
          ? rows.map((row) => Object.fromEntries(Object.entries(projection).map(([alias, column]) => [alias, row[column]])))
          : rows;
        return Promise.resolve(projected).then(resolve, reject);
      },
    };
    return query;
  };
  const insert = () => {
    let row: Row = {};
    return {
      values(values: Row) { row = values; fake.data.consentSettings.push(values); return this; },
      onConflictDoNothing() { return this; },
      returning() { return Promise.resolve([row]); },
    };
  };
  return { db: { select, insert }, schema };
});

vi.mock('../../../src/modules/users/users.service', () => ({
  haversineKm: (a1: number, b1: number, a2: number, b2: number) => (a1 === a2 && b1 === b2 ? 0 : 100),
}));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: { get: vi.fn(), set: vi.fn(), del: vi.fn(), smembers: vi.fn() } }));

import { canLikeForLove, canLikeForLoveBatch } from '../../../src/modules/consent/consent.service';

const ACCEPTED = 'ACCEPTED';
const user = (id: string, over: Row = {}): Row => ({ id, bannedAt: null, latitude: 10, longitude: 10, ...over });
const settings = (userId: string, over: Row = {}): Row => ({
  userId, loveEnabled: true, loveProposalEnabled: true, loveLikeVisibility: 'everyone', ...over,
});
const follow = (followerId: string, followingId: string): Row => ({ followerId, followingId, status: ACCEPTED });
const block = (blockerId: string, blockedId: string): Row => ({ blockerId, blockedId });

interface Dataset { users: Row[]; settings: Row[]; follows: Row[]; blocks: Row[] }
const load = (data: Dataset): void => {
  fake.data.users = data.users;
  fake.data.consentSettings = data.settings;
  fake.data.follows = data.follows;
  fake.data.blocks = data.blocks;
};

describe('canLikeForLoveBatch — équivalence avec canLikeForLove', () => {
  it('décide identiquement sur tous les cas limites en un seul appel batch', async () => {
    const targets = ['blockedOut', 'blockedIn', 'banned', 'noSettings', 'noLove', 'noProposal',
      'friend', 'fof', 'nearby', 'stranger', 'minor'];
    const userOverrides: Record<string, Row> = {
      banned: { bannedAt: new Date() },
      nearby: { latitude: 0, longitude: 0 },
      minor: { birthdate: '2015-01-01' },
    };
    const data: Dataset = {
      users: [
        user('me', { latitude: 0, longitude: 0 }),
        ...targets.map((id) => user(id, userOverrides[id] ?? {})),
      ],
      settings: [
        settings('me'),
        settings('minor'),
        settings('noLove', { loveEnabled: false }),
        settings('noProposal', { loveProposalEnabled: false }),
        settings('friend', { loveLikeVisibility: 'friends' }),
        settings('fof', { loveLikeVisibility: 'friends_of_friends' }),
        settings('nearby', { loveLikeVisibility: 'nearby' }),
        settings('stranger', { loveLikeVisibility: 'friends' }),
      ],
      follows: [follow('me', 'friend'), follow('friend', 'me'), follow('friend', 'fof')],
      blocks: [block('me', 'blockedOut'), block('blockedIn', 'me')],
    };
    const expected: Record<string, boolean> = {
      blockedOut: false, blockedIn: false, banned: false, noSettings: false, noLove: false,
      noProposal: false, friend: true, fof: true, nearby: true, stranger: false,
      // L'âge reste filtré par les call sites (`computeAge(...) >= 18`), pas par le helper.
      minor: true,
    };

    load(data);
    const sequential: Record<string, boolean> = {};
    for (const id of targets) sequential[id] = await canLikeForLove('me', id);

    load(data); // canLikeForLove persistait les réglages par défaut : on repart du même état.
    const batch = await canLikeForLoveBatch('me', targets);

    expect(sequential).toEqual(expected);
    expect(Object.fromEntries(batch)).toEqual(sequential);
    expect(batch.size).toBe(targets.length);
  });

  it('rejette tout quand le viewer est banni ou désactive Love', async () => {
    const data: Dataset = {
      users: [user('me'), user('a'), user('b', { bannedAt: new Date() })],
      settings: [settings('me'), settings('a'), settings('b')],
      follows: [], blocks: [],
    };
    load(data);
    const beforeBan = await canLikeForLoveBatch('me', ['a', 'b']);
    expect(Object.fromEntries(beforeBan)).toEqual({ a: true, b: false });

    load({ ...data, users: [user('me', { bannedAt: new Date() }), user('a'), user('b')] });
    expect([...(await canLikeForLoveBatch('me', ['a', 'b'])).values()]).toEqual([false, false]);

    load({ ...data, settings: [settings('me', { loveEnabled: false }), settings('a'), settings('b')] });
    expect([...(await canLikeForLoveBatch('me', ['a', 'b'])).values()]).toEqual([false, false]);
  });

  it('ignore l’appelant et les doublons, et ne requête rien pour une liste vide', async () => {
    load({ users: [user('me'), user('a')], settings: [settings('me'), settings('a')], follows: [], blocks: [] });
    expect((await canLikeForLoveBatch('me', ['me', 'a', 'a'])).size).toBe(1);
    expect((await canLikeForLoveBatch('me', [])).size).toBe(0);
  });
});
