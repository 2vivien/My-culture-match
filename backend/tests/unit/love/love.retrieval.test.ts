import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RETRIEVAL_WINDOW } from '../../../src/modules/love/love.config';
import { utcDayStamp } from '../../../src/modules/love/love.quota';

const h = vi.hoisted(() => ({
  select: vi.fn(),
  limits: [] as number[],
  wheres: [] as string[],
}));

vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { select: h.select }, schema };
});
vi.mock('drizzle-orm', () => ({
  and: (...a: unknown[]) => ({ and: a }),
  eq: (...a: unknown[]) => ({ eq: a }),
  gte: (...a: unknown[]) => ({ gte: a }),
  lt: (...a: unknown[]) => ({ lt: a }),
  isNull: (...a: unknown[]) => ({ isNull: a }),
  asc: (...a: unknown[]) => ({ asc: a }),
}));

import {
  loveMd5Key,
  mergeRotationChunks,
  rankWindowByMd5,
  retrieveLovePool,
  rotationStartId,
  type LoveCandidateRow,
} from '../../../src/modules/love/love.retrieval';

function fakeRow(id: string): LoveCandidateRow {
  return { id } as unknown as LoveCandidateRow;
}

function fakeChain(rows: LoveCandidateRow[]) {
  const chain = {
    from: () => chain,
    where: (cond: unknown) => {
      h.wheres.push(JSON.stringify(cond));
      return chain;
    },
    orderBy: () => chain,
    limit: (n: number) => {
      h.limits.push(n);
      return Promise.resolve(rows);
    },
  };
  return chain;
}

const NOW = new Date('2026-12-13T10:00:00.000Z');
const DAY = utcDayStamp(NOW);

beforeEach(() => {
  h.select.mockReset();
  h.limits.length = 0;
  h.wheres.length = 0;
});

describe('loveMd5Key / rotationStartId', () => {
  it('reproduit la clé md5 historique PG (id:viewer:jour)', () => {
    expect(loveMd5Key('u1', 'viewer', '2026-12-13')).toBe('6b668dbd52df03712de382e6a2f54dc8');
  });

  it('point de départ déterministe et propre au viewer/jour', () => {
    expect(rotationStartId('viewer', '2026-12-13')).toBe('0dd6ae9903d272ce05db1dd6c3e38f15');
    expect(rotationStartId('viewer', '2026-12-13')).toBe(rotationStartId('viewer', '2026-12-13'));
    expect(rotationStartId('autre', '2026-12-13')).not.toBe(rotationStartId('viewer', '2026-12-13'));
    expect(rotationStartId('viewer', '2026-12-14')).not.toBe(rotationStartId('viewer', '2026-12-13'));
  });
});

describe('rankWindowByMd5', () => {
  it('trie par md5 croissant (implémentation indépendante) puis borne', () => {
    const ids = ['u-b', 'u-a', 'u-d', 'u-c', 'u-e'];
    const md5 = (s: string) => createHash('md5').update(s).digest('hex');
    const expected = [...ids]
      .sort((a, b) => {
        const ka = md5(`${a}:v1:${DAY}`);
        const kb = md5(`${b}:v1:${DAY}`);
        return ka < kb ? -1 : ka > kb ? 1 : a.localeCompare(b);
      })
      .slice(0, 3);
    const ranked = rankWindowByMd5(ids.map(fakeRow), 'v1', DAY, 3);
    expect(ranked.map((r) => r.id)).toEqual(expected);
  });
});

describe('mergeRotationChunks', () => {
  it('fusionne les chunks, déduplique par id et borne à la fenêtre', () => {
    const merged = mergeRotationChunks(
      [fakeRow('a'), fakeRow('b')],
      [fakeRow('b'), fakeRow('c'), fakeRow('d')],
      3,
    );
    expect(merged.map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('retrieveLovePool', () => {
  it('chunk plein : une seule lecture bornée, tri md5 puis LIMIT 300', async () => {
    const rows = Array.from({ length: RETRIEVAL_WINDOW }, (_v, i) => fakeRow(`candidate-${String(i).padStart(4, '0')}`));
    h.select.mockReturnValue(fakeChain(rows));

    const result = await retrieveLovePool('viewer', NOW);

    expect(h.select).toHaveBeenCalledTimes(1);
    expect(h.limits).toEqual([RETRIEVAL_WINDOW]);
    expect(h.wheres[0]).toContain('"gte"');
    expect(result).toHaveLength(300);
    expect(result.map((r) => r.id)).toEqual(rankWindowByMd5(rows, 'viewer', DAY, 300).map((r) => r.id));
  });

  it('chunk partiel : rotation complétée par les ids sous le départ', async () => {
    const first = [fakeRow('x-1'), fakeRow('x-2'), fakeRow('x-3')];
    const second = [fakeRow('y-1'), fakeRow('y-2')];
    h.select
      .mockReturnValueOnce(fakeChain(first))
      .mockReturnValueOnce(fakeChain(second));

    const result = await retrieveLovePool('viewer', NOW);

    expect(h.select).toHaveBeenCalledTimes(2);
    expect(h.limits).toEqual([RETRIEVAL_WINDOW, RETRIEVAL_WINDOW - first.length]);
    expect(h.wheres[0]).toContain('"gte"');
    expect(h.wheres[1]).toContain('"lt"');
    expect(result.map((r) => r.id)).toEqual(
      rankWindowByMd5([...first, ...second], 'viewer', DAY, 300).map((r) => r.id),
    );
  });
});
