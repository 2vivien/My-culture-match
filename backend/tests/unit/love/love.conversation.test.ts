import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  parseLoveQuery: vi.fn(),
  searchLove: vi.fn(),
  validateCriteria: vi.fn((c: unknown) => c),
  consumeLoveQuota: vi.fn(),
  getLoveProfileAnswers: vi.fn(),
  assertLoveAdultUser: vi.fn(),
}));
vi.mock('../../../src/modules/love/love.ai', () => ({ parseLoveQuery: h.parseLoveQuery, validateCriteria: h.validateCriteria }));
// Ce fichier couvre le chemin legacy : le défaut global est désormais V2 ('on').
vi.mock('../../../src/config/env', () => ({ env: { LOVE_RANKER_V2: 'off' } }));
vi.mock('../../../src/modules/love/love.service', () => ({ searchLoveWithCriteria: h.searchLove }));
vi.mock('../../../src/modules/love/love.admissibility', () => ({ assertLoveAdultUser: h.assertLoveAdultUser }));
vi.mock('../../../src/modules/love/love.quota.service', () => ({ consumeLoveQuota: h.consumeLoveQuota }));
vi.mock('../../../src/modules/love/love.profile.service', () => ({ getLoveProfileAnswers: h.getLoveProfileAnswers }));
vi.mock('../../../src/modules/love/love.search-confirmation', () => ({
  issueSearchConfirmation: vi.fn(() => ({ token: 'signed-token', criteriaHash: 'hash', expiresAt: '2030-01-01T00:00:00.000Z' })),
}));

import { handleLoveConversation, loveConversationSchema } from '../../../src/modules/love/love.conversation';

const profile = {
  goals: ['serious'],
  relationship: 'casual',
  values: ['respect', 'honesty', 'family'],
  lifestyle: ['travel', 'music', 'sport', 'cooking', 'reading'],
  distance: 'km25',
};

beforeEach(() => {
  vi.clearAllMocks();
  h.consumeLoveQuota.mockResolvedValue({ limit: 5, used: 2, remaining: 3, unlimited: false });
  h.getLoveProfileAnswers.mockResolvedValue(null);
  h.assertLoveAdultUser.mockResolvedValue(undefined);
});

describe('loveConversationSchema', () => {
  it('accepte 1 à 12 messages non vides et les nettoie', () => {
    expect(loveConversationSchema.parse({ messages: ['  salut  '] }).messages).toEqual(['salut']);
  });
  it('refuse une liste vide, trop longue ou un message vide', () => {
    expect(loveConversationSchema.safeParse({ messages: [] }).success).toBe(false);
    expect(loveConversationSchema.safeParse({ messages: Array(13).fill('a') }).success).toBe(false);
    expect(loveConversationSchema.safeParse({ messages: ['   '] }).success).toBe(false);
    expect(loveConversationSchema.safeParse({ messages: ['a'.repeat(1001)] }).success).toBe(false);
  });
});

describe('handleLoveConversation', () => {
  it('concatène les messages pour l’analyse', async () => {
    h.parseLoveQuery.mockResolvedValue({});
    await handleLoveConversation('u1', ['une femme', 'sérieuse']);
    expect(h.parseLoveQuery).toHaveBeenCalledWith('une femme\nsérieuse');
  });

  it.each([
    [{}, ['gender', 'age', 'goal'], 'une femme, un homme'],
    [{ genders: ['female'] }, ['age', 'goal'], 'tranche d’âge'],
    [{ genders: ['female'], ageMax: 40 }, ['goal'], 'sérieux, sans engagement'],
  ])('pose la question suivante quand il manque des critères (%j)', async (criteria, missing, replyPart) => {
    h.parseLoveQuery.mockResolvedValue(criteria);
    const out = await handleLoveConversation('u1', ['x']);
    expect(out.phase).toBe('clarifying');
    expect(out.missing).toEqual(missing);
    expect(out.reply).toContain(replyPart);
    expect(out.remainingSearches).toBe(3);
    expect(out.confirmation).toBeUndefined();
    expect(h.searchLove).not.toHaveBeenCalled();
  });

  it('#345 : critères complets = proposition signée, le moteur n’est jamais appelé', async () => {
    const criteria = { genders: ['male'], ageMin: 30, relationshipGoal: 'serious' };
    h.parseLoveQuery.mockResolvedValue(criteria);
    const out = await handleLoveConversation('u1', ['un homme', 'sérieux', '30 ans']);
    expect(h.searchLove).not.toHaveBeenCalled();
    expect(h.validateCriteria).toHaveBeenCalledWith(criteria);
    expect(out).toMatchObject({ phase: 'proposal', missing: [], remainingSearches: 3, ignored: [], confirmation: { token: 'signed-token' } });
    expect(out.criteria).toMatchObject(criteria);
    expect(out).not.toHaveProperty('results');
    expect(h.consumeLoveQuota).toHaveBeenCalledTimes(1);
    expect(h.consumeLoveQuota).toHaveBeenCalledWith('search', 'u1');
  });

  it('consomme le quota avant tout appel LLM, y compris en phase de clarification', async () => {
    h.parseLoveQuery.mockResolvedValue({});
    const order: string[] = [];
    h.consumeLoveQuota.mockImplementation(async () => { order.push('quota'); return { limit: 5, used: 1, remaining: 4, unlimited: false }; });
    h.parseLoveQuery.mockImplementation(async () => { order.push('llm'); return {}; });
    await handleLoveConversation('u1', ['x']);
    expect(order).toEqual(['quota', 'llm']);
    expect(h.consumeLoveQuota).toHaveBeenCalledTimes(1);
  });

  it('quand le quota est épuisé, n\'appelle jamais le modèle', async () => {
    h.consumeLoveQuota.mockRejectedValue(Object.assign(new Error('quota'), { status: 429, code: 'LOVE_SEARCH_QUOTA' }));
    await expect(handleLoveConversation('u1', ['x'])).rejects.toMatchObject({ status: 429 });
    expect(h.parseLoveQuery).not.toHaveBeenCalled();
    expect(h.searchLove).not.toHaveBeenCalled();
  });

  it('le profil Love complète le but relationnel manquant et la distance', async () => {
    h.parseLoveQuery.mockResolvedValue({ genders: ['female'], ageMin: 25 });
    h.getLoveProfileAnswers.mockResolvedValue(profile);
    const out = await handleLoveConversation('u1', ['une femme de 25 ans']);
    expect(out.phase).toBe('proposal');
    expect(out.criteria).toMatchObject({ relationshipGoal: 'casual', distanceKm: 25, genders: ['female'] });
  });

  it('la demande actuelle prime sur le profil', async () => {
    h.parseLoveQuery.mockResolvedValue({ genders: ['male'], ageMin: 30, relationshipGoal: 'serious', distanceKm: 100 });
    h.getLoveProfileAnswers.mockResolvedValue(profile);
    const out = await handleLoveConversation('u1', ['x']);
    expect(out.criteria).toMatchObject({ relationshipGoal: 'serious', distanceKm: 100 });
  });

  it('signale les catégories sensibles ignorées dans la réponse', async () => {
    h.parseLoveQuery.mockResolvedValue({});
    const out = await handleLoveConversation('u1', ['quelqu’un de musulman']);
    expect(out.ignored).toEqual(['religion']);
    expect(out.reply).toContain('Je n’utilise pas de critères liés à : religion');
  });
});
