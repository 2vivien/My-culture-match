import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

const h = vi.hoisted(() => ({ insert: vi.fn(), warn: vi.fn() }));
vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { insert: h.insert }, schema };
});
vi.mock('../../../src/middleware/logger', () => ({ logger: { warn: h.warn } }));

import { recordProductEvent } from '../../../src/modules/analytics/product-events.service';
import { FOLLOW_SENT_STATUSES } from '../../../src/modules/analytics/product-events.policy';

beforeEach(() => vi.resetAllMocks());

describe('recordProductEvent — écriture best-effort partagée par les producteurs internes', () => {
  it('insère un événement connu avec des propriétés sanitisées', async () => {
    const ins = chain(undefined);
    h.insert.mockReturnValue(ins);
    await recordProductEvent('u1', 'follow_sent', { status: FOLLOW_SENT_STATUSES[0], email: 'a@b.co' });
    expect(ins.args.values![0]).toMatchObject({
      userId: 'u1', event: 'follow_sent', properties: { status: FOLLOW_SENT_STATUSES[0] },
    });
    expect(h.warn).not.toHaveBeenCalled();
  });

  it('accepte telles quelles les propriétés conformes des producteurs internes', async () => {
    const cases = [
      ['follow_sent', { status: FOLLOW_SENT_STATUSES[0] }],
      ['follow_sent', { status: 'PENDING' }],
      ['follow_accepted', {}],
      ['follow_declined', {}],
      ['love_request_declined', {}],
      ['love_like', {}],
      ['love_pass', {}],
      ['love_request_sent', {}],
      ['love_request_accepted', {}],
      ['onboarding_completed', {}],
      ['signup_completed', {}],
      ['impression', { count: 12 }],
    ] as const;
    const chains: Array<ReturnType<typeof chain>> = [];
    h.insert.mockImplementation(() => { const ins = chain(undefined); chains.push(ins); return ins; });
    for (const [event, properties] of cases) await recordProductEvent('u1', event, properties);
    expect(chains.map((ins) => ins.args.values![0])).toEqual(cases.map(([event, properties]) => ({
      userId: 'u1', event, properties,
    })));
    expect(h.warn).not.toHaveBeenCalled();
  });

  it('ignore un event hors taxonomie sans écrire', async () => {
    await expect(recordProductEvent('u1', 'not_in_taxonomy', {})).resolves.toBeUndefined();
    expect(h.insert).not.toHaveBeenCalled();
  });

  it('ne propage jamais une erreur d’écriture (chemin utilisateur préservé)', async () => {
    h.insert.mockImplementation(() => { throw new Error('PG indisponible'); });
    await expect(recordProductEvent('u1', 'love_like', {})).resolves.toBeUndefined();
    expect(h.warn).toHaveBeenCalled();
  });
});
