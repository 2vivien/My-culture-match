import { describe, expect, it } from 'vitest';
import {
  declaredContextScore, originScore, residenceScore, situationScore,
} from '../../../src/modules/love/love.declared-context';
import { buildComponents } from '../../../src/modules/love/love.components';
import type { LoveDeclaredContext, LoveFeatures } from '../../../src/modules/love/love.types';

const ctx = (over: Partial<LoveDeclaredContext> = {}): LoveDeclaredContext => ({ ...over });

describe('contexte culturel déclaré — lectures souples', () => {
  it('origine : égal = 1, différent = 0,5 neutre, absent = indisponible', () => {
    expect(originScore(ctx({ ethnicity: 'wolof' }), ctx({ ethnicity: 'wolof' }))).toBe(1);
    expect(originScore(ctx({ ethnicity: 'wolof' }), ctx({ ethnicity: 'serere' }))).toBe(0.5);
    // Moyenne des lectures comparables seules.
    expect(originScore(ctx({ ethnicity: 'wolof', region: 'dakar' }), ctx({ ethnicity: 'wolof', region: 'thies' }))).toBe(0.75);
    expect(originScore(ctx({ ethnicity: 'wolof' }), ctx({}))).toBeNull();
    expect(originScore(null, ctx({ ethnicity: 'wolof' }))).toBeNull();
    expect(originScore(null, null)).toBeNull();
    // Symétrie.
    expect(originScore(ctx({ village: 'mbour' }), ctx({ village: 'saly' })))
      .toBe(originScore(ctx({ village: 'saly' }), ctx({ village: 'mbour' })));
  });

  it('résidence IP uniquement : source ip exigée des deux côtés, user/absente = jamais une lecture', () => {
    const user = { residenceSource: 'ip' as const, residenceCity: 'dakar', residenceCountry: 'sn' };
    expect(residenceScore(ctx(user), ctx({ ...user }))).toBe(1);
    // Même ville, pays absent d'un seul côté : 0,75.
    expect(residenceScore(ctx(user), ctx({ residenceSource: 'ip', residenceCity: 'dakar' }))).toBe(0.75);
    // Même ville mais pays différents : lecture basse, jamais la ville seule.
    expect(residenceScore(ctx(user), ctx({ ...user, residenceCountry: 'fr' }))).toBe(0.25);
    // Même région + pays, villes différentes : 0,75.
    expect(residenceScore(
      ctx({ residenceSource: 'ip', residenceRegion: 'dakar', residenceCountry: 'sn', residenceCity: 'pikine' }),
      ctx({ residenceSource: 'ip', residenceRegion: 'dakar', residenceCountry: 'sn', residenceCity: 'guediawaye' }),
    )).toBe(0.75);
    // Même pays seul : 0,5. Pays différents sans ville commune : 0,25.
    expect(residenceScore(ctx(user), ctx({ residenceSource: 'ip', residenceCountry: 'sn', residenceCity: 'thies' }))).toBe(0.5);
    expect(residenceScore(ctx(user), ctx({ residenceSource: 'ip', residenceCountry: 'fr' }))).toBe(0.25);
    // Ancienne résidence déclarée (`user`, d'un côté ou des deux) : ignorée,
    // elle sera écrasée au prochain login IP réussi. Source absente : idem.
    expect(residenceScore(ctx(user), ctx({ ...user, residenceSource: 'user' }))).toBeNull();
    expect(residenceScore(ctx({ ...user, residenceSource: 'user' }), ctx({ ...user, residenceSource: 'user' }))).toBeNull();
    expect(residenceScore(ctx({ residenceCity: 'dakar', residenceCountry: 'sn' }), ctx(user))).toBeNull();
  });

  it('situation : même groupe = 1, groupes opposés = 0,35 souple, compliqué = indisponible', () => {
    expect(situationScore(ctx({ situation: 'celibataire' }), ctx({ situation: 'divorce' }))).toBe(1);
    expect(situationScore(ctx({ situation: 'marie' }), ctx({ situation: 'en_couple' }))).toBe(1);
    expect(situationScore(ctx({ situation: 'celibataire' }), ctx({ situation: 'marie' }))).toBe(0.35);
    expect(situationScore(ctx({ situation: 'complique' }), ctx({ situation: 'celibataire' }))).toBeNull();
    expect(situationScore(ctx({ situation: 'inconnu' }), ctx({ situation: 'celibataire' }))).toBeNull();
    expect(situationScore(ctx({}), ctx({ situation: 'celibataire' }))).toBeNull();
  });

  it('agrégat : moyenne des lectures disponibles, null si aucune', () => {
    expect(declaredContextScore(ctx({ ethnicity: 'wolof', situation: 'celibataire' }), ctx({ ethnicity: 'wolof', situation: 'veuf' }))).toBe(1);
    expect(declaredContextScore(ctx({ ethnicity: 'wolof' }), ctx({ ethnicity: 'serere' }))).toBe(0.5);
    expect(declaredContextScore(null, null)).toBeNull();
    // Résidence IP seule disponible (même ville, aucun pays) : lecture ville = 1.
    expect(declaredContextScore(ctx({ residenceSource: 'ip', residenceCity: 'dakar' }), ctx({ residenceSource: 'ip', residenceCity: 'dakar' }))).toBe(1);
    expect(declaredContextScore(ctx({ residenceSource: 'user', residenceCity: 'dakar' }), ctx({ residenceSource: 'ip', residenceCity: 'dakar' }))).toBeNull();
  });
});

describe('contexte déclaré dans les composantes (poids inchangés)', () => {
  const features = (over: Partial<LoveFeatures> = {}): LoveFeatures => ({
    id: 'u', values: [], hardValues: [], lifestyle: [], languages: [], goal: null,
    intercultural: false, radiusKm: null, position: null, completed: true, age: 30,
    gender: null, country: null, ...over,
  });

  it('sans contexte déclaré : ancienne culture exacte (langue + tags), context null', () => {
    const a = features({ languages: ['fr'], lifestyle: ['culture', 'travel'] });
    const b = features({ languages: ['fr', 'en'], lifestyle: ['culture', 'sport'] });
    const c = buildComponents(a, b);
    expect(c.context).toBeNull();
    expect(c.culture).toBeCloseTo(0.75, 12); // langue 1, tags 1/2, pas de 3e lecture
  });

  it('même ethnie déclarée : 3e lecture de culture, aucun poids déplacé', () => {
    const extra = { declaredContext: ctx({ ethnicity: 'wolof' }) };
    const a = features({ languages: ['fr'], lifestyle: ['culture', 'travel'], ...extra });
    const b = features({ languages: ['fr', 'en'], lifestyle: ['culture', 'sport'], ...extra });
    const c = buildComponents(a, b);
    expect(c.context).toBe(1);
    expect(c.culture).toBeCloseTo((1 + 0.5 + 1) / 3, 12);
  });

  it('contexte seul disponible : la culture devient lisible au lieu de null', () => {
    const a = features({ declaredContext: ctx({ ethnicity: 'wolof' }) });
    const b = features({ declaredContext: ctx({ ethnicity: 'wolof' }) });
    const c = buildComponents(a, b);
    expect(c.language).toBeNull();
    expect(c.context).toBe(1);
    expect(c.culture).toBe(1);
    const diff = buildComponents(a, features({ declaredContext: ctx({ ethnicity: 'serere' }) }));
    expect(diff.context).toBe(0.5);
    expect(diff.culture).toBe(0.5);
  });
});
