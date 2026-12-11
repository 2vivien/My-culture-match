import { z } from 'zod';
import { detectSensitiveCategories, type SensitiveCategory } from './love.guardrails';

/** Vocabulaires contrôlés (docs/love-algorithm/01-onboarding-and-features.md). */
export const LOVE_GOALS = ['serious', 'progressive', 'open', 'intercultural'] as const;
export const LOVE_RELATIONSHIPS = ['serious', 'casual', 'slow', 'unsure'] as const;
export const LOVE_VALUES = ['respect', 'honesty', 'fidelity', 'freedom', 'family', 'ambition', 'curiosity', 'spirituality', 'humor', 'stability', 'adventure', 'empathy', 'communication', 'independence', 'creativity'] as const;
export const LOVE_LIFESTYLE = ['travel', 'music', 'sport', 'cooking', 'reading', 'art', 'entrepreneurship', 'technology', 'nature', 'going-out', 'games', 'cinema', 'learning', 'family', 'culture', 'languages'] as const;
export const LOVE_DISTANCES = ['city', 'km25', 'km50', 'km100', 'country', 'international'] as const;
/** Communication préférée (Q7) : `none` = sans préférence déclarée → signal indisponible. */
export const LOVE_COMMUNICATIONS = ['frequent', 'daily', 'weekly', 'spontaneous', 'none'] as const;
/** Gestion d'un désaccord (Q8) : `depends` = neutre → signal indisponible, jamais pénalisant. */
export const LOVE_CONFLICT_STYLES = ['immediate', 'distance', 'reflect', 'written', 'depends'] as const;

const unique = <T extends z.ZodTypeAny>(item: T, min: number, max: number) =>
  z.array(item).min(min).max(max).refine((a) => new Set(a).size === a.length, 'Valeurs en double');

/** Sous-ensemble optionnel des valeurs déclarées : non négociable / négociable. */
const valueSubset = () => unique(z.enum(LOVE_VALUES), 0, LOVE_VALUES.length).optional();

/** Sous-ensemble optionnel des centres d'intérêt : à partager absolument / à garder pour soi. */
const lifestyleSubset = () => unique(z.enum(LOVE_LIFESTYLE), 0, LOVE_LIFESTYLE.length).optional();

/**
 * Legacy : ancien champ astrologie du profil (heure/lieu déclarés). Conservé pour compatibilité
 * des profils déjà stockés ; le questionnaire ne le pose plus — le moteur calcule le thème depuis
 * la date de naissance seule. Latitude sans longitude (ou l'inverse) reste refusée.
 */
const astrologySchema = z.object({
  enabled: z.boolean(),
  birthTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Heure au format HH:MM').optional(),
  birthLatitude: z.number().min(-90).max(90).optional(),
  birthLongitude: z.number().min(-180).max(180).optional(),
  birthPlaceLabel: z.string().trim().max(120).optional(),
}).strict().superRefine((v, ctx) => {
  if ((v.birthLatitude === undefined) !== (v.birthLongitude === undefined)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['birthLatitude'], message: 'Latitude et longitude du lieu de naissance ensemble' });
  }
});

/** Les 6 questions de première utilisation de Love ; chaque réponse reste modifiable. */
export const loveProfileSchema = z
  .object({
    goals: unique(z.enum(LOVE_GOALS), 1, 4),
    relationship: z.enum(LOVE_RELATIONSHIPS),
    values: unique(z.enum(LOVE_VALUES), 3, 5),
    valuesHard: valueSubset(),
    valuesSoft: valueSubset(),
    lifestyle: unique(z.enum(LOVE_LIFESTYLE), 5, 8),
    lifestyleShared: lifestyleSubset(),
    lifestylePersonal: lifestyleSubset(),
    distance: z.enum(LOVE_DISTANCES),
    communication: z.enum(LOVE_COMMUNICATIONS).optional(),
    conflictStyle: z.enum(LOVE_CONFLICT_STYLES).optional(),
    astrology: astrologySchema.optional(),
    understood: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((answers, ctx) => {
    const declared = new Set<string>(answers.values);
    for (const key of ['valuesHard', 'valuesSoft'] as const) {
      const list = answers[key];
      if (list?.some((v) => !declared.has(v))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: 'Sous-ensemble des valeurs déclarées uniquement' });
      }
    }
    const overlap = answers.valuesHard?.filter((v) => answers.valuesSoft?.includes(v)) ?? [];
    if (overlap.length > 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['valuesHard'], message: 'Valeur dure et douce en même temps' });
    }
    const declaredLifestyle = new Set<string>(answers.lifestyle);
    for (const key of ['lifestyleShared', 'lifestylePersonal'] as const) {
      const list = answers[key];
      if (list?.some((v) => !declaredLifestyle.has(v))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: 'Sous-ensemble des centres d’intérêt déclarés uniquement' });
      }
    }
    const lsOverlap = answers.lifestyleShared?.filter((v) => answers.lifestylePersonal?.includes(v)) ?? [];
    if (lsOverlap.length > 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['lifestyleShared'], message: 'Centre d’intérêt à partager et personnel en même temps' });
    }
  });

export type LoveProfileAnswers = z.infer<typeof loveProfileSchema>;

const DISTANCE_KM: Record<(typeof LOVE_DISTANCES)[number], number | undefined> = {
  city: 15,
  km25: 25,
  km50: 50,
  km100: 100,
  country: undefined,
  international: undefined,
};

const GOAL_FROM_RELATIONSHIP: Record<(typeof LOVE_RELATIONSHIPS)[number], 'serious' | 'casual' | 'open'> = {
  serious: 'serious',
  casual: 'casual',
  slow: 'open',
  unsure: 'open',
};

/**
 * Valeurs par défaut d'une recherche Love issues du profil : elles ne complètent que ce que la
 * personne n'a pas dit dans sa demande (ce qu'elle écrit maintenant prime sur son profil).
 */
export function profileSearchDefaults(answers: LoveProfileAnswers): { relationshipGoal: 'serious' | 'casual' | 'open'; distanceKm?: number } {
  const distanceKm = DISTANCE_KM[answers.distance];
  return { relationshipGoal: GOAL_FROM_RELATIONSHIP[answers.relationship], ...(distanceKm !== undefined ? { distanceKm } : {}) };
}

/** Catalogue servi au front pour construire le questionnaire sans dupliquer les vocabulaires. */
export const LOVE_QUESTIONS = [
  { key: 'goals', kind: 'multi', min: 1, max: 4, options: LOVE_GOALS },
  { key: 'relationship', kind: 'single', options: LOVE_RELATIONSHIPS },
  { key: 'values', kind: 'multi', min: 3, max: 5, options: LOVE_VALUES },
  // Questions au choix (Q1-Q8) : on répond à tout, pas de « passer ». Seul le texte libre est facultatif.
  { key: 'valuesHard', kind: 'multi', min: 1, max: 5, options: LOVE_VALUES },
  { key: 'lifestyle', kind: 'multi', min: 5, max: 8, options: LOVE_LIFESTYLE },
  { key: 'lifestyleShared', kind: 'multi', min: 1, max: 8, options: LOVE_LIFESTYLE },
  { key: 'lifestylePersonal', kind: 'multi', min: 1, max: 8, options: LOVE_LIFESTYLE },
  { key: 'distance', kind: 'single', options: LOVE_DISTANCES },
  { key: 'communication', kind: 'single', options: LOVE_COMMUNICATIONS },
  { key: 'conflictStyle', kind: 'single', options: LOVE_CONFLICT_STYLES },
  // Aucune question astro : l'astrologie est calculée dans le moteur depuis la date de naissance.
  { key: 'understood', kind: 'text', max: 500, optional: true },
] as const;

/**
 * Valeurs du questionnaire qui touchent à une catégorie sensible (religion) : elles restent
 * affichables sur le profil mais ne sont jamais transmises au moteur de classement.
 */
export const NON_MATCHING_VALUES: readonly string[] = ['spirituality'];

export interface LoveMatchingSignals {
  goals: string[];
  relationship: LoveProfileAnswers['relationship'];
  values: string[];
  /** Définis uniquement si le profil a explicitement qualifié ses valeurs ; sinon retrocompat. */
  hardValues?: string[];
  softValues?: string[];
  lifestyle: string[];
  /** Partage déclaré des centres d'intérêt (Q6) ; absents = traitement égal par défaut. */
  lifestyleShared?: string[];
  lifestylePersonal?: string[];
  distance: LoveProfileAnswers['distance'];
  /** Communication préférée (Q7) et gestion d'un désaccord (Q8) déclarées, si renseignées. */
  communication?: LoveProfileAnswers['communication'];
  conflictStyle?: LoveProfileAnswers['conflictStyle'];
}

/**
 * Seule vue du profil autorisée à piloter un filtrage ou un classement : la réponse libre
 * (`understood`) n'en fait jamais partie et les valeurs sensibles en sont retirées.
 */
export function matchingSignals(answers: LoveProfileAnswers): LoveMatchingSignals {
  const visible = (list: readonly string[] | undefined) =>
    list?.filter((v) => !NON_MATCHING_VALUES.includes(v));
  return {
    goals: [...answers.goals],
    relationship: answers.relationship,
    values: visible(answers.values) ?? [],
    ...(answers.valuesHard !== undefined ? { hardValues: visible(answers.valuesHard) } : {}),
    ...(answers.valuesSoft !== undefined ? { softValues: visible(answers.valuesSoft) } : {}),
    lifestyle: [...answers.lifestyle],
    ...(answers.lifestyleShared !== undefined ? { lifestyleShared: [...answers.lifestyleShared] } : {}),
    ...(answers.lifestylePersonal !== undefined ? { lifestylePersonal: [...answers.lifestylePersonal] } : {}),
    distance: answers.distance,
    ...(answers.communication !== undefined ? { communication: answers.communication } : {}),
    ...(answers.conflictStyle !== undefined ? { conflictStyle: answers.conflictStyle } : {}),
  };
}

/** Catégories sensibles évoquées dans le profil (réponse libre + valeurs sensibles), sans doublon. */
export function sensitiveCategoriesInProfile(answers: LoveProfileAnswers): SensitiveCategory[] {
  const found = new Set<SensitiveCategory>(answers.understood ? detectSensitiveCategories(answers.understood) : []);
  if (answers.values.some((v) => NON_MATCHING_VALUES.includes(v))) found.add('religion');
  return [...found];
}
