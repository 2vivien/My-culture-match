import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  env: { LOVE_RANKER_V2: 'on' as 'on' | 'off' },
  search: vi.fn(), consume: vi.fn(), refund: vi.fn(), getQuota: vi.fn(), assertAdult: vi.fn(), profile: vi.fn(),
  create: vi.fn(), createExecuted: vi.fn(), textSearch: vi.fn(), claim: vi.fn(), complete: vi.fn(), fail: vi.fn(), release: vi.fn(), getOwned: vi.fn(),
}));
vi.mock('../../../src/config/env', () => ({ env: h.env }));
vi.mock('../../../src/modules/love/love.admissibility', () => ({ assertLoveAdultUser: h.assertAdult }));
vi.mock('../../../src/modules/love/love.profile.service', () => ({ getLoveProfileAnswers: h.profile }));
vi.mock('../../../src/modules/love/love.quota.service', () => ({ consumeLoveSearchQuotaRefundable: h.consume, getLoveQuota: h.getQuota }));
vi.mock('../../../src/modules/love/love.service', () => ({ LOVE_ENGINE_UNAVAILABLE: 'LOVE_ENGINE_UNAVAILABLE', searchLoveWithCriteria: h.search, searchLove: h.textSearch }));
vi.mock('../../../src/modules/love/love.snapshots', async () => {
  const { AppError } = await import('../../../src/shared/utils/AppError');
  return {
    createProposedSnapshot: h.create, createExecutedSnapshot: h.createExecuted, claimProposedSnapshot: h.claim, completeSnapshot: h.complete, failSnapshot: h.fail,
    releaseSnapshotClaim: h.release, getOwnedSnapshot: h.getOwned,
    snapshotNotFound: () => AppError.notFound('Sélection introuvable', 'SNAPSHOT_NOT_FOUND'),
  };
});
import { AppError } from '../../../src/shared/utils/AppError';
import { canonicalJson, criteriaHash } from '../../../src/modules/love/love.search-confirmation';
import { proposeLoveSearch, runConfirmedLoveSearch, runTextLoveSearch } from '../../../src/modules/love/love.search-confirm';

const criteria = { genders: ['female' as const], ageMin: 25, relationshipGoal: 'serious' as const, keywords: [] as string[] };
const engine = { algorithmVersion: 'love-v2', policyVersion: 'love-v2-1' };
const claimed = { id: 's1', userId: 'u1', status: 'running', criteria };

beforeEach(() => {
  vi.clearAllMocks();
  h.env.LOVE_RANKER_V2 = 'on';
  h.assertAdult.mockResolvedValue(undefined);
  h.profile.mockResolvedValue(null);
  h.consume.mockResolvedValue({ state: { limit: 3, used: 1, remaining: 2, unlimited: false }, refund: h.refund });
  h.getQuota.mockResolvedValue({ remaining: 3 });
  h.claim.mockResolvedValue(claimed);
  h.search.mockResolvedValue({ criteria, results: [{ id: 'c2', matchScore: 81, raw: 0.81, confidence: 0.7, reasons: ['r2'] }, { id: 'c1', matchScore: 70, reasons: ['r1'] }], engine });
});

describe('empreinte des critères', () => {
  it('JSON canonique indépendant de l’ordre des clés', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(criteriaHash({ ageMin: 25, genders: ['female'] })).toBe(criteriaHash({ genders: ['female'], ageMin: 25 }));
  });
});

describe('#346 : proposition = snapshot', () => {
  it('crée un snapshot proposed avec les critères et leur empreinte, sans appel moteur', async () => {
    h.create.mockResolvedValue({ id: 's9', expiresAt: new Date('2030-01-01T00:00:00Z') });
    const out = await proposeLoveSearch('u1', criteria, 'conv1');
    expect(h.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', conversationId: 'conv1', criteria, criteriaHash: criteriaHash(criteria) }));
    expect(out).toEqual({ snapshotId: 's9', criteriaHash: criteriaHash(criteria), expiresAt: '2030-01-01T00:00:00.000Z' });
    expect(h.search).not.toHaveBeenCalled();
  });
});

describe('#345/#346 : POST /love/searches', () => {
  it('lance le moteur sur les critères du snapshot et enregistre sa liste exacte', async () => {
    const out = await runConfirmedLoveSearch('u1', { snapshotId: 's1' });
    expect(h.search).toHaveBeenCalledWith('u1', criteria, { skipQuota: true });
    expect(h.complete).toHaveBeenCalledWith('u1', 's1', expect.objectContaining({
      algorithmVersion: 'love-v2',
      items: [expect.objectContaining({ candidateId: 'c2', scoreDisplay: 81, scoreRaw: 0.81, reasons: ['r2'] }), expect.objectContaining({ candidateId: 'c1' })],
    }));
    expect(out).toMatchObject({ kind: 'results', snapshotId: 's1', remainingSearches: 2 });
    expect(out.results.map((r) => r.id)).toEqual(['c2', 'c1']);
  });

  it('résultat vide : snapshot exécuté sans item, état vide explicite', async () => {
    h.search.mockResolvedValue({ criteria, results: [], engine });
    const out = await runConfirmedLoveSearch('u1', { snapshotId: 's1' });
    expect(h.complete).toHaveBeenCalledWith('u1', 's1', expect.objectContaining({ items: [] }));
    expect(out.kind).toBe('empty');
    expect(out.reply).not.toMatch(/Voilà/);
  });

  it('snapshot inconnu ou d’un autre utilisateur : 404, aucun appel moteur', async () => {
    h.claim.mockResolvedValue(null); h.getOwned.mockResolvedValue(null);
    await expect(runConfirmedLoveSearch('u2', { snapshotId: 's1' })).rejects.toMatchObject({ status: 404, code: 'SNAPSHOT_NOT_FOUND' });
    expect(h.search).not.toHaveBeenCalled();
    expect(h.consume).not.toHaveBeenCalled();
  });

  it('double clic : 409, aucun second appel moteur', async () => {
    h.claim.mockResolvedValue(null); h.getOwned.mockResolvedValue({ ...claimed, status: 'executed' });
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ code: 'LOVE_SEARCH_ALREADY_RUN' });
    expect(h.search).not.toHaveBeenCalled();
  });

  it('proposition expirée : 410', async () => {
    h.claim.mockResolvedValue(null); h.getOwned.mockResolvedValue({ ...claimed, status: 'proposed' });
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ status: 410 });
  });

  it('panne moteur : quota rendu, proposition libérée, aucun item écrit', async () => {
    h.search.mockRejectedValue(new AppError(503, 'LOVE_ENGINE_UNAVAILABLE', 'down'));
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ status: 503 });
    expect(h.refund).toHaveBeenCalledTimes(1);
    expect(h.release).toHaveBeenCalledWith('u1', 's1');
    expect(h.complete).not.toHaveBeenCalled();
  });

  it('erreur métier du moteur (Love désactivé) : snapshot failed avec son code', async () => {
    h.search.mockRejectedValue(AppError.forbidden('off', 'LOVE_DISABLED'));
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ code: 'LOVE_DISABLED' });
    expect(h.fail).toHaveBeenCalledWith('u1', 's1', 'LOVE_DISABLED');
  });

  it('erreur métier du moteur : quota rendu', async () => {
    h.search.mockRejectedValue(AppError.forbidden('off', 'LOVE_DISABLED'));
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ code: 'LOVE_DISABLED' });
    expect(h.refund).toHaveBeenCalledTimes(1);
  });

  it('écriture de la sélection en échec : quota rendu, proposition libérée (jamais bloquée en running)', async () => {
    h.complete.mockRejectedValueOnce(new Error('connexion perdue'));
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toThrow('connexion perdue');
    expect(h.refund).toHaveBeenCalledTimes(1);
    expect(h.release).toHaveBeenCalledWith('u1', 's1');
  });

  it('exécution abandonnée (bail dépassé) : 410 comme une proposition expirée, pas 409', async () => {
    h.claim.mockResolvedValue(null);
    h.getOwned.mockResolvedValue({ ...claimed, status: 'running', expiresAt: new Date(Date.now() - 1000) });
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ status: 410 });
  });

  it('exécution en cours (bail valide) : 409', async () => {
    h.claim.mockResolvedValue(null);
    h.getOwned.mockResolvedValue({ ...claimed, status: 'running', expiresAt: new Date(Date.now() + 60_000) });
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ code: 'LOVE_SEARCH_ALREADY_RUN' });
  });

  it('quota épuisé : 429, proposition libérée, aucun appel moteur', async () => {
    h.consume.mockRejectedValue(AppError.tooMany('quota', 'LOVE_SEARCH_QUOTA'));
    await expect(runConfirmedLoveSearch('u1', { snapshotId: 's1' })).rejects.toMatchObject({ status: 429 });
    expect(h.release).toHaveBeenCalledWith('u1', 's1');
    expect(h.search).not.toHaveBeenCalled();
  });

  it('chemin legacy (flag off) : pas de second débit du quota, moteur déclaré', async () => {
    h.env.LOVE_RANKER_V2 = 'off';
    h.search.mockResolvedValue({ criteria, results: [], engine: { algorithmVersion: 'legacy', policyVersion: 'legacy' } });
    const out = await runConfirmedLoveSearch('u1', { snapshotId: 's1' });
    expect(h.consume).not.toHaveBeenCalled();
    expect(h.complete).toHaveBeenCalledWith('u1', 's1', expect.objectContaining({ algorithmVersion: 'legacy' }));
    expect(out.remainingSearches).toBe(3);
  });
});

describe('POST /love/search : la recherche texte devient un snapshot exécuté', () => {
  it('enregistre la liste exacte du moteur (source text_search) et renvoie son identifiant', async () => {
    h.textSearch.mockResolvedValue({ query: 'q', criteria, results: [{ id: 'c2', matchScore: 81, reasons: ['r2'] }], remainingSearches: 2, engine });
    h.createExecuted.mockResolvedValue({ id: 'snap-text' });
    const out = await runTextLoveSearch('u1', 'une femme sérieuse');
    expect(h.createExecuted).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'u1', criteria, criteriaHash: criteriaHash(criteria), algorithmVersion: 'love-v2',
      items: [expect.objectContaining({ candidateId: 'c2', scoreDisplay: 81 })],
    }));
    expect(out).toMatchObject({ snapshotId: 'snap-text', results: [{ id: 'c2' }] });
  });
});
