import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  parse: vi.fn(), searchLove: vi.fn(), assertAdult: vi.fn(), validateCriteria: vi.fn((c: unknown) => c),
  consume: vi.fn(), getQuota: vi.fn(), profile: vi.fn(),
}));
vi.mock('../../../src/modules/love/love.ai', () => ({ parseLoveQuery: h.parse, validateCriteria: h.validateCriteria }));
vi.mock('../../../src/modules/love/love.service', () => ({ searchLoveWithCriteria: h.searchLove }));
vi.mock('../../../src/modules/love/love.admissibility', () => ({ assertLoveAdultUser: h.assertAdult }));
vi.mock('../../../src/modules/love/love.quota.service', () => ({ consumeLoveQuota: h.consume, getLoveQuota: h.getQuota }));
vi.mock('../../../src/modules/love/love.profile.service', () => ({ getLoveProfileAnswers: h.profile }));
import { handleLoveConversationV2 } from '../../../src/modules/love/love.conversation.v2';

const full = { genders: ['female'], ageMin: 25, relationshipGoal: 'serious' };

beforeEach(() => {
  vi.clearAllMocks();
  h.assertAdult.mockResolvedValue(undefined);
  h.consume.mockResolvedValue({ limit: 3, used: 1, remaining: 2, unlimited: false });
  h.getQuota.mockResolvedValue({ limit: 3, used: 0, remaining: 3, unlimited: false });
  h.profile.mockResolvedValue(null);
  h.searchLove.mockResolvedValue({ results: [{ id: 'c1' }], remainingSearches: 2 });
});

describe('séquence A5 de la conversation V2', () => {
  it('clarification : LLM meteré, aucun quota search consommé', async () => {
    h.parse.mockResolvedValue({});
    const out = await handleLoveConversationV2('u1', ['x']);
    expect(out.phase).toBe('clarifying');
    expect(h.consume).toHaveBeenCalledTimes(1);
    expect(h.consume).toHaveBeenCalledWith('conversation_llm', 'u1');
    expect(h.getQuota).toHaveBeenCalledWith('search', 'u1');
    expect(h.searchLove).not.toHaveBeenCalled();
    expect(out.remainingSearches).toBe(3);
  });

  it('résultats : conversation_llm puis search, reste issu du quota search', async () => {
    h.parse.mockResolvedValue(full);
    const out = await handleLoveConversationV2('u1', ['une femme de 25 ans sérieuse']);
    expect(h.consume).toHaveBeenCalledTimes(2);
    expect(h.consume.mock.calls.map((c) => c[0])).toEqual(['conversation_llm', 'search']);
    expect(h.searchLove).toHaveBeenCalledWith('u1', full, { skipQuota: true });
    expect(h.validateCriteria).toHaveBeenCalledWith(full);
    expect(out.criteria).toMatchObject(full);
    expect(out.phase).toBe('results');
    expect(out.remainingSearches).toBe(2);
  });

  it('résultats sans communication déclarée : propose la question de suivi passable', async () => {
    h.parse.mockResolvedValue(full);
    const out = await handleLoveConversationV2('u1', ['une femme sérieuse']);
    expect(out.followUp).toBeDefined();
    expect(out.followUp).toContain('Tu peux passer');
  });

  it('résultats avec communication déclarée : aucun suivi, critère reporté tel quel', async () => {
    h.parse.mockResolvedValue({ ...full, communication: 'daily' });
    const out = await handleLoveConversationV2('u1', ['chaque jour']);
    expect(out.followUp).toBeUndefined();
    expect(out.criteria.communication).toBe('daily');
  });

  it('429 conversation_llm : le modèle n’est jamais appelé', async () => {
    h.consume.mockRejectedValue(Object.assign(new Error('quota'), { status: 429, code: 'LOVE_CONVERSATION_LLM_QUOTA' }));
    await expect(handleLoveConversationV2('u1', ['x'])).rejects.toMatchObject({ status: 429 });
    expect(h.parse).not.toHaveBeenCalled();
  });

  it('429 search au tour résultat : le quota LLM déjà consommé n’est pas remboursé', async () => {
    h.parse.mockResolvedValue(full);
    h.consume.mockImplementation(async (kind: string) => {
      if (kind === 'search') throw Object.assign(new Error('quota'), { status: 429, code: 'LOVE_SEARCH_QUOTA' });
      return { limit: 12, used: 1, remaining: 11, unlimited: false };
    });
    await expect(handleLoveConversationV2('u1', ['x'])).rejects.toMatchObject({ status: 429 });
    expect(h.consume).toHaveBeenCalledTimes(2);
    expect(h.parse).toHaveBeenCalledTimes(1);
    expect(h.searchLove).not.toHaveBeenCalled();
  });

  it('#345 : résultat vide = état vide explicite, jamais un message de succès', async () => {
    h.parse.mockResolvedValue(full);
    h.searchLove.mockResolvedValue({ results: [], remainingSearches: 2 });
    const out = await handleLoveConversationV2('u1', ['une femme sérieuse']);
    expect(out.phase).toBe('results');
    expect(out.results).toEqual([]);
    expect(out.reply).toContain('aucun profil');
    expect(out.reply).not.toMatch(/Voilà/);
    expect(out.followUp).toBeUndefined();
  });

  it('#345 : le texte annonce exactement le nombre de profils renvoyés par le moteur', async () => {
    h.parse.mockResolvedValue(full);
    h.searchLove.mockResolvedValue({ results: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }], remainingSearches: 2 });
    const out = await handleLoveConversationV2('u1', ['une femme sérieuse']);
    expect(out.reply).toContain('3 profils');
    expect(out.results?.map((r) => r.id)).toEqual(['c1', 'c2', 'c3']);
  });
});
