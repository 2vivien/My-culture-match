import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

const h = vi.hoisted(() => ({ select: vi.fn(), insert: vi.fn(), del: vi.fn() }));
vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { select: h.select, insert: h.insert }, schema };
});
vi.mock('../../../src/infrastructure/monitoring/metrics', () => ({ loveQuestionnairesCompletedTotal: { inc: vi.fn() } }));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: { del: h.del } }));

import { getLoveProfile, saveLoveProfile } from '../../../src/modules/love/love.profile.service';

const general = {
  values: ['Liberté', 'Santé'], criteria: ['Humour', 'Communication'],
  intention: 'marriage', diaspora: 'yes',
};
const validAnswers = {
  goals: ['open' as const], relationship: 'casual' as const,
  values: ['respect' as const, 'honesty' as const, 'family' as const],
  lifestyle: ['travel' as const, 'music' as const, 'sport' as const, 'cooking' as const, 'reading' as const],
  distance: 'km50' as const,
};

beforeEach(() => { vi.resetAllMocks(); });

describe('GET profil Love — suggestions additives', () => {
  it('propose des suggestions sans les enregistrer comme réponses', async () => {
    h.select.mockReturnValueOnce(chain([])).mockReturnValueOnce(chain([general]));
    const dto = await getLoveProfile('u1');
    expect(dto.completed).toBe(false);
    expect(dto.answers).toBeNull();
    expect(dto.suggestions).toEqual({
      goals: ['serious'], relationship: 'serious',
      values: ['humor', 'communication', 'freedom'], distance: 'international',
    });
    // Seuls les champs généraux autorisés sont sélectionnés pour les suggestions.
    expect(Object.keys(h.select.mock.calls[1]![0] as object)).toEqual(['values', 'criteria', 'intention', 'diaspora']);
  });

  it('les réponses déjà enregistrées restent prioritaires et inchangées', async () => {
    h.select.mockReturnValueOnce(chain([{ answers: validAnswers }])).mockReturnValueOnce(chain([general]));
    const dto = await getLoveProfile('u1');
    expect(dto.completed).toBe(true);
    expect(dto.answers?.relationship).toBe('casual');
    expect(dto.suggestions?.relationship).toBe('serious');
  });

  it('sans correspondance générale : aucune clé suggestions', async () => {
    h.select.mockReturnValueOnce(chain([])).mockReturnValueOnce(chain([{ values: [], criteria: [], intention: 'dating', diaspora: 'no' }]));
    const dto = await getLoveProfile('u1');
    expect(dto).not.toHaveProperty('suggestions');
  });

  it('saveLoveProfile invalide le cache candidats du viewer après upsert', async () => {
    h.insert.mockReturnValue({ values: () => ({ onConflictDoUpdate: vi.fn().mockResolvedValue(undefined) }) });
    h.del.mockResolvedValue(1);
    h.select
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ answers: validAnswers }]))
      .mockReturnValueOnce(chain([general]));
    const dto = await saveLoveProfile('u1', validAnswers);
    expect(dto.completed).toBe(true);
    expect(h.del).toHaveBeenCalledWith('love:candidates:u1');
  });
});
