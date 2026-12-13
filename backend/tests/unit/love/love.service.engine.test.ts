import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  env: { LOVE_RANKER_V2: 'on' as 'on' | 'off' },
  v2: vi.fn(), v2Criteria: vi.fn(), legacy: vi.fn(), legacyCriteria: vi.fn(), inc: vi.fn(),
}));
vi.mock('../../../src/config/env', () => ({ env: h.env }));
vi.mock('../../../src/middleware/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));
vi.mock('../../../src/infrastructure/monitoring/metrics', () => ({ loveEngineErrorsTotal: { inc: h.inc } }));
vi.mock('../../../src/modules/love/love.search', () => ({ searchLoveV2: h.v2, searchLoveV2WithCriteria: h.v2Criteria, getLoveSearchQuota: vi.fn() }));
vi.mock('../../../src/modules/love/legacy/love-legacy.search', () => ({ searchLoveLegacy: h.legacy, searchLoveLegacyWithCriteria: h.legacyCriteria }));
vi.mock('../../../src/modules/love/legacy/love-legacy.candidates', () => ({ getLoveCandidatesLegacy: vi.fn() }));
vi.mock('../../../src/modules/love/love.candidates', () => ({ getLoveCandidatesV2: vi.fn() }));
vi.mock('../../../src/modules/love/love.swipe', () => ({ swipe: vi.fn() }));
vi.mock('../../../src/modules/love/love.requests', () => ({}));
vi.mock('../../../src/modules/love/love.active', () => ({}));
vi.mock('../../../src/modules/love/love.admissibility', () => ({}));
import { AppError } from '../../../src/shared/utils/AppError';
import { LOVE_ENGINE_UNAVAILABLE, searchLove, searchLoveWithCriteria } from '../../../src/modules/love/love.service';

const criteria = { genders: ['female' as const], ageMin: 25, relationshipGoal: 'serious' as const };
const ok = { query: '', criteria, results: [{ id: 'c1' }], remainingSearches: 2 };

beforeEach(() => {
  vi.clearAllMocks();
  h.env.LOVE_RANKER_V2 = 'on';
});

describe('#345 : aucun repli silencieux du moteur Love', () => {
  it('panne technique du V2 (voie structurée) : 503, aucun appel legacy, compteur incrémenté', async () => {
    h.v2Criteria.mockRejectedValue(new Error('pg down'));
    await expect(searchLoveWithCriteria('u1', criteria)).rejects.toMatchObject({ status: 503, code: LOVE_ENGINE_UNAVAILABLE });
    expect(h.legacyCriteria).not.toHaveBeenCalled();
    expect(h.inc).toHaveBeenCalledWith({ engine: 'love-v2' });
  });

  it('panne technique du V2 (voie texte) : 503, aucun appel legacy', async () => {
    h.v2.mockRejectedValue(new Error('timeout'));
    await expect(searchLove('u1', 'une femme sérieuse')).rejects.toMatchObject({ status: 503, code: LOVE_ENGINE_UNAVAILABLE });
    expect(h.legacy).not.toHaveBeenCalled();
  });

  it('les erreurs métier remontent telles quelles, sans bascule ni compteur', async () => {
    const quota = AppError.tooMany('Quota atteint', 'LOVE_SEARCH_QUOTA');
    h.v2Criteria.mockRejectedValue(quota);
    await expect(searchLoveWithCriteria('u1', criteria)).rejects.toBe(quota);
    expect(h.legacyCriteria).not.toHaveBeenCalled();
    expect(h.inc).not.toHaveBeenCalled();
  });

  it('succès V2 : liste et ordre inchangés, moteur déclaré', async () => {
    h.v2Criteria.mockResolvedValue(ok);
    const out = await searchLoveWithCriteria('u1', criteria);
    expect(out.results).toEqual(ok.results);
    expect(out.engine.algorithmVersion).toBe('love-v2');
  });

  it('legacy uniquement sur flag explicite, et déclaré comme tel', async () => {
    h.env.LOVE_RANKER_V2 = 'off';
    h.legacyCriteria.mockResolvedValue(ok);
    const out = await searchLoveWithCriteria('u1', criteria);
    expect(h.v2Criteria).not.toHaveBeenCalled();
    expect(out.engine).toEqual({ algorithmVersion: 'legacy', policyVersion: 'legacy' });
  });
});
