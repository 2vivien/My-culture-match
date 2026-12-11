import { describe, expect, it } from 'vitest';
import { buildReasons } from '../../../src/modules/love/love.explanations';
import type { Components } from '../../../src/modules/love/love.types';

const none: Components = { values: null, goal: null, language: null, culture: null, interests: null, distance: null };
const all: Components = { values: 1, goal: 1, language: 1, culture: 1, interests: 1, distance: 1 };

describe('explications whitelistées', () => {
  it('aucune raison inventée quand tout est indisponible', () => {
    expect(buildReasons(none)).toEqual([]);
  });

  it('max 3 raisons, ordre déterministe par poids W10', () => {
    expect(buildReasons(all)).toEqual(['Valeurs compatibles', 'Objectif relationnel proche', 'Intérêts communs']);
  });

  it('aucun mot sensible ni inférence privée', () => {
    const joined = buildReasons(all).join(' ').toLowerCase();
    for (const forbidden of ['religion', 'ethnie', 'santé', 'orientation', 'politique', 'ia pense', 'wolof', 'dakar', 'célibataire', 'marié']) {
      expect(joined).not.toContain(forbidden);
    }
  });

  it('seuil respecté : une composante faible ne produit pas de raison', () => {
    expect(buildReasons({ ...all, values: 0.2 })).not.toContain('Valeurs compatibles');
    expect(buildReasons({ ...none, distance: 0.8 })).toEqual(['Distance compatible']);
  });

  it('contexte culturel déclaré : raison générique seule, jamais le détail', () => {
    expect(buildReasons({ ...none, context: 0.75 })).toEqual(['Contexte culturel proche']);
    expect(buildReasons({ ...none, context: 0.74 })).toEqual([]);
    expect(buildReasons({ ...none, context: null })).toEqual([]);
    const joined = buildReasons({ ...all, context: 1 }).join(' ').toLowerCase();
    for (const forbidden of ['ethnie', 'village', 'pays', 'situation', 'célibataire', 'marié']) {
      expect(joined).not.toContain(forbidden);
    }
  });
});
