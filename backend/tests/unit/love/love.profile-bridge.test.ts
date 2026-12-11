import { describe, expect, it } from 'vitest';
import {
  canonicalizeGeneralValues, loveQuestionnaireSuggestions, suggestLoveValuesFromCriteria,
} from '../../../src/modules/love/love.profile-bridge';

describe('pont fermé profil général → Love', () => {
  it('traduit uniquement les libellés généraux sémantiquement équivalents', () => {
    expect(canonicalizeGeneralValues([
      'Foi & Spiritualité', "Famille d'abord", 'Ambition & Réussite', 'Tradition & Coutumes',
      'Solidarité', 'Communication', 'Paix & Équilibre', 'Indépendance', 'Loyauté absolue',
      'Liberté', 'Éducation', 'Santé',
    ])).toEqual(['family', 'ambition', 'communication', 'independence', 'freedom']);
  });

  it('conserve les codes Love, normalise accents/casse, déduplique et exclut le sensible', () => {
    expect(canonicalizeGeneralValues([' Respect ', 'LIBERTÉ', 'freedom', 'spirituality', null as unknown as string])).toEqual(['respect', 'freedom']);
    expect(canonicalizeGeneralValues(null)).toEqual([]);
    expect(canonicalizeGeneralValues(undefined)).toEqual([]);
    expect(canonicalizeGeneralValues(['Famille'])).toEqual([]); // aucun fuzzy
  });

  it('les critères généraux ne suggèrent que leurs équivalences fermées', () => {
    expect(suggestLoveValuesFromCriteria([
      'Communication', 'Respect mutuel', 'Foi partagée', 'Ambition commune', 'Humour',
      'Stabilité financière', 'Tendresse', 'Honnêteté', 'Passion', 'Autonomie',
      'Projet familial', 'Culture', 'Proximité',
    ])).toEqual(['communication', 'respect', 'ambition', 'humor', 'honesty', 'independence', 'family']);
  });

  it('suggestions : marriage→serious et diaspora oui→international, rien d’autre n’écrit une réponse', () => {
    expect(loveQuestionnaireSuggestions({
      values: ['Santé', 'Liberté'], criteria: ['Humour', 'Communication'],
      intention: 'marriage', diaspora: 'yes',
    })).toEqual({
      goals: ['serious'], relationship: 'serious',
      values: ['humor', 'communication', 'freedom'], distance: 'international',
    });
    expect(loveQuestionnaireSuggestions({ intention: 'dating', diaspora: 'maybe' })).toEqual({});
    expect(loveQuestionnaireSuggestions({ intention: 'friendship', diaspora: 'no' })).toEqual({});
  });

  it('les suggestions de valeurs restent dans la borne Q3 (3 à 5) et sans champ sensible', () => {
    const out = loveQuestionnaireSuggestions({
      criteria: ['Communication', 'Respect mutuel', 'Ambition commune', 'Humour', 'Honnêteté', 'Autonomie', 'Projet familial'],
      intention: 'marriage', diaspora: 'yes',
    });
    expect(out.values).toHaveLength(5);
    expect(Object.keys(out)).toEqual(expect.arrayContaining(['goals', 'relationship', 'values', 'distance']));
    for (const key of ['ethnicity', 'region', 'village', 'residenceCountry', 'situation', 'occupation', 'preference', 'familyQuiz']) {
      expect(Object.keys(out)).not.toContain(key);
    }
  });
});
