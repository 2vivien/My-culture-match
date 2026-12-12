import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    env: { LOVE_RANKER_V2: 'on' as 'on' | 'off', BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret' },
    redis: {
      set: vi.fn(async (k: string, v: string, _px: string, _ttl: number, nx: string) => {
        if (nx === 'NX' && store.has(k)) return null;
        store.set(k, v); return 'OK';
      }),
      del: vi.fn(async (k: string) => { store.delete(k); return 1; }),
    },
    search: vi.fn(), consume: vi.fn(), refund: vi.fn(), getQuota: vi.fn(), assertAdult: vi.fn(), profile: vi.fn(),
  };
});
vi.mock('../../../src/config/env', () => ({ env: h.env }));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/modules/love/love.admissibility', () => ({ assertLoveAdultUser: h.assertAdult }));
vi.mock('../../../src/modules/love/love.profile.service', () => ({ getLoveProfileAnswers: h.profile }));
vi.mock('../../../src/modules/love/love.quota.service', () => ({ consumeLoveSearchQuotaRefundable: h.consume, getLoveQuota: h.getQuota }));
vi.mock('../../../src/modules/love/love.service', () => ({ LOVE_ENGINE_UNAVAILABLE: 'LOVE_ENGINE_UNAVAILABLE', searchLoveWithCriteria: h.search }));
import { AppError } from '../../../src/shared/utils/AppError';
import {
  canonicalJson, criteriaHash, issueSearchConfirmation, runConfirmedLoveSearch, SEARCH_CONFIRMATION_TTL_MS, verifySearchConfirmation,
} from '../../../src/modules/love/love.search-confirm';

const criteria = { genders: ['female' as const], ageMin: 25, relationshipGoal: 'serious' as const, keywords: [] as string[] };
const engine = { algorithmVersion: 'love-v2', policyVersion: 'love-v2-1' };

beforeEach(() => {
  vi.clearAllMocks();
  h.store.clear();
  h.env.LOVE_RANKER_V2 = 'on';
  h.assertAdult.mockResolvedValue(undefined);
  h.profile.mockResolvedValue(null);
  h.consume.mockResolvedValue({ state: { limit: 3, used: 1, remaining: 2, unlimited: false }, refund: h.refund });
  h.getQuota.mockResolvedValue({ remaining: 3 });
  h.search.mockResolvedValue({ criteria, results: [{ id: 'c2' }, { id: 'c1' }], engine });
});

describe('jeton de confirmation', () => {
  it('JSON canonique indépendant de l’ordre des clés', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(criteriaHash({ ageMin: 25, genders: ['female'] })).toBe(criteriaHash({ genders: ['female'], ageMin: 25 }));
  });

  it('accepte le jeton émis pour cet utilisateur et ces critères', () => {
    const { token } = issueSearchConfirmation('u1', criteria);
    expect(() => verifySearchConfirmation('u1', criteria, token)).not.toThrow();
  });

  it.each([
    ['autre utilisateur', 'u2', criteria],
    ['critères modifiés', 'u1', { ...criteria, ageMin: 19 }],
  ])('refuse : %s', (_label, user, crit) => {
    const { token } = issueSearchConfirmation('u1', criteria);
    expect(() => verifySearchConfirmation(user, crit, token)).toThrow(expect.objectContaining({ code: 'LOVE_SEARCH_CONFIRMATION_INVALID' }));
  });

  it('refuse un jeton falsifié ou tronqué', () => {
    const { token } = issueSearchConfirmation('u1', criteria);
    const [payload] = token.split('.');
    expect(() => verifySearchConfirmation('u1', criteria, `${payload}.AAAA`)).toThrow(AppError);
    expect(() => verifySearchConfirmation('u1', criteria, payload!)).toThrow(AppError);
  });

  it('refuse un jeton expiré', () => {
    const now = new Date('2027-01-01T10:00:00Z');
    const { token } = issueSearchConfirmation('u1', criteria, now);
    const later = new Date(now.getTime() + SEARCH_CONFIRMATION_TTL_MS + 1);
    expect(() => verifySearchConfirmation('u1', criteria, token, later)).toThrow(expect.objectContaining({ code: 'LOVE_SEARCH_CONFIRMATION_EXPIRED' }));
  });
});

describe('#345 : POST /love/searches', () => {
  it('lance le moteur une fois, renvoie sa liste et son ordre tels quels', async () => {
    const { token } = issueSearchConfirmation('u1', criteria);
    const out = await runConfirmedLoveSearch('u1', { criteria, confirmationToken: token });
    expect(h.search).toHaveBeenCalledTimes(1);
    expect(h.search).toHaveBeenCalledWith('u1', criteria, { skipQuota: true });
    expect(out.kind).toBe('results');
    expect(out.results.map((r) => r.id)).toEqual(['c2', 'c1']);
    expect(out.engine).toEqual(engine);
    expect(out.reply).toContain('2 profils');
    expect(out.remainingSearches).toBe(2);
  });

  it('jeton à usage unique : un double clic ne relance pas le moteur', async () => {
    const { token } = issueSearchConfirmation('u1', criteria);
    await runConfirmedLoveSearch('u1', { criteria, confirmationToken: token });
    await expect(runConfirmedLoveSearch('u1', { criteria, confirmationToken: token })).rejects.toMatchObject({ code: 'LOVE_SEARCH_ALREADY_RUN' });
    expect(h.search).toHaveBeenCalledTimes(1);
  });

  it('sans jeton valide, aucun appel moteur ni quota', async () => {
    await expect(runConfirmedLoveSearch('u1', { criteria, confirmationToken: 'x'.repeat(40) })).rejects.toMatchObject({ status: 403 });
    expect(h.search).not.toHaveBeenCalled();
    expect(h.consume).not.toHaveBeenCalled();
  });

  it('résultat vide : état vide explicite', async () => {
    h.search.mockResolvedValue({ criteria, results: [], engine });
    const { token } = issueSearchConfirmation('u1', criteria);
    const out = await runConfirmedLoveSearch('u1', { criteria, confirmationToken: token });
    expect(out.kind).toBe('empty');
    expect(out.results).toEqual([]);
    expect(out.reply).not.toMatch(/Voilà/);
    expect(out.followUp).toBeUndefined();
  });

  it('panne moteur : quota rendu, jeton réutilisable, erreur propagée', async () => {
    h.search.mockRejectedValueOnce(new AppError(503, 'LOVE_ENGINE_UNAVAILABLE', 'down'));
    const { token } = issueSearchConfirmation('u1', criteria);
    await expect(runConfirmedLoveSearch('u1', { criteria, confirmationToken: token })).rejects.toMatchObject({ status: 503 });
    expect(h.refund).toHaveBeenCalledTimes(1);
    await expect(runConfirmedLoveSearch('u1', { criteria, confirmationToken: token })).resolves.toMatchObject({ kind: 'results' });
  });

  it('quota épuisé : 429 et jeton libéré', async () => {
    h.consume.mockRejectedValueOnce(AppError.tooMany('quota', 'LOVE_SEARCH_QUOTA'));
    const { token } = issueSearchConfirmation('u1', criteria);
    await expect(runConfirmedLoveSearch('u1', { criteria, confirmationToken: token })).rejects.toMatchObject({ status: 429 });
    expect(h.search).not.toHaveBeenCalled();
    expect(h.store.size).toBe(0);
  });

  it('critères invalides : 400 sans appel moteur', async () => {
    await expect(runConfirmedLoveSearch('u1', { criteria: { ageMin: 12 }, confirmationToken: 'x'.repeat(40) })).rejects.toMatchObject({ code: 'LOVE_CRITERIA_INVALID' });
    expect(h.search).not.toHaveBeenCalled();
  });

  it('chemin legacy (flag off) : pas de second débit du quota search', async () => {
    h.env.LOVE_RANKER_V2 = 'off';
    const { token } = issueSearchConfirmation('u1', criteria);
    const out = await runConfirmedLoveSearch('u1', { criteria, confirmationToken: token });
    expect(h.consume).not.toHaveBeenCalled();
    expect(out.remainingSearches).toBe(3);
  });
});
