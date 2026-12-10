import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  select: vi.fn(), graphSources: vi.fn(), nearbySources: vi.fn(), eventSources: vi.fn(),
}));
vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, {
    get: (_target, name: string) => new Proxy({}, {
      get: (_table, column: string | symbol) => column === Symbol.toPrimitive ? () => name : `${name}.${String(column)}`,
    }),
  });
  return { db: { select: h.select }, schema };
});
vi.mock('../../../src/modules/follows/follow-suggestion.sources', () => ({ graphSources: h.graphSources }));
vi.mock('../../../src/modules/follows/follow-suggestion.sources.context', () => ({
  nearbySources: h.nearbySources, eventSources: h.eventSources,
}));

import { retrieveSuggestions } from '../../../src/modules/follows/follow-suggestion.retrieval';
import type { SuggestionRow } from '../../../src/modules/follows/follow-suggestion.types';

/** Chaque table renvoie ses résultats file d'attente, quelle que soit l'ordre des Promise.all. */
function selectByTable(queues: Record<string, unknown[][]>): void {
  h.select.mockImplementation(() => {
    let result: unknown[] = [];
    const proxy: unknown = new Proxy({}, {
      get(_target, prop: string | symbol) {
        if (prop === 'then') return (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) =>
          Promise.resolve(result).then(resolve, reject);
        return (...args: unknown[]) => {
          if (prop === 'from') {
            const table = String(args[0]);
            result = queues[table]?.shift() ?? [];
                      }
          return proxy;
        };
      },
    });
    return proxy;
  });
}

function row(id: string): SuggestionRow {
  return {
    id, name: id, username: id, avatar: null, isPrivate: false, values: null, criteria: null,
    languages: null, intention: null, seeking: null, preference: null, diaspora: null,
    familyQuiz: null, bio: null, country: null, location: null, followersCount: 10,
    lastLoginAt: null, createdAt: new Date('2026-01-01T00:00:00Z'), bannedAt: null,
    age: 25, profileCompleted: true,
  };
}

const viewer = row('me');
const graph = {
  fof: new Map([['a', { mutualCount: 3, firstMutualId: 'm1' }]]),
  tribe: ['b', 'a'], pool: ['c', 'a', 'b'], newcomer: ['d'], exploration: ['e'],
};

beforeEach(() => {
  vi.resetAllMocks();
  h.graphSources.mockResolvedValue(graph);
  h.nearbySources.mockResolvedValue(new Map([['f', 2]]));
  h.eventSources.mockResolvedValue(new Map([['g', 1]]));
  selectByTable({
    users: [[viewer], ['a', 'b', 'c', 'd', 'f', 'g', 'e'].map(row), [{ id: 'm1', username: 'kofi' }]],
    tribeMembers: [[{ tribeId: 't1' }], [{ userId: 'a', tribeId: 't1' }]],
  });
});

describe('retrieveSuggestions', () => {
  it('déduplique selon la priorité S1>S3>S4>S2>S5>S6>S7', async () => {
    const result = await retrieveSuggestions('me', Date.parse('2026-01-01T00:00:00Z'));
    expect(result.candidates.map((candidate) => candidate.id)).toEqual(['a', 'b', 'c', 'd', 'f', 'g', 'e']);
    expect(['a', 'b', 'c', 'd', 'f', 'g', 'e'].map((id) => result.meta.get(id)?.source))
      .toEqual(['fof', 'tribe', 'pool', 'newcomer', 'nearby', 'event', 'exploration']);
  });

  it('agrège les amis communs, la distance et les RSVP sans exposer la distance dans la ligne', async () => {
    const result = await retrieveSuggestions('me');
    expect(result.meta.get('a')).toMatchObject({
      mutualCount: 3, firstMutualId: 'm1', mutualUsername: 'kofi',
    });
    expect(result.meta.get('f')).toMatchObject({ distanceKm: 2, geoAuthorized: true });
    expect(result.meta.get('g')?.sharedRsvpCount).toBe(1);
    expect(result.meta.get('e')?.exploration).toBe(true);
    expect(result.candidates.find((candidate) => candidate.id === 'f')).not.toHaveProperty('distanceKm');
    expect(result.tribes.get('a')).toEqual(['t1']);
  });

  it('plafonne l’union à 300 candidats', async () => {
    const many = Array.from({ length: 400 }, (_, index) => `u${index}`);
    h.graphSources.mockResolvedValueOnce({ ...graph, pool: many, tribe: [], fof: new Map(), newcomer: [], exploration: [] });
    selectByTable({ users: [[viewer], many.slice(0, 300).map(row), []], tribeMembers: [[], []] });
    const result = await retrieveSuggestions('me');
    expect(result.candidates).toHaveLength(300);
  });

  it('lève une erreur pour un lecteur introuvable', async () => {
    selectByTable({ users: [[], [], []], tribeMembers: [[], []] });
    await expect(retrieveSuggestions('ghost')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});
