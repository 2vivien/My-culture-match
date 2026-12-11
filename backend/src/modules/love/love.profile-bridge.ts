/**
 * Pont fermé profil général → Love : traduction sémantique exacte uniquement.
 * Aucun fuzzy, aucune inférence depuis l'origine, la résidence, la situation,
 * la profession ou les préférences d'origine. Les suggestions ne deviennent des
 * réponses Love que lorsque l'utilisateur les valide dans le questionnaire.
 */
import { LOVE_VALUES, NON_MATCHING_VALUES } from './love.profile';

export type LoveValueCode = (typeof LOVE_VALUES)[number];
export type LoveSuggestionGoal = 'serious' | 'progressive' | 'open' | 'intercultural';

export interface GeneralProfileForLoveSuggestions {
  values?: readonly string[] | null;
  criteria?: readonly string[] | null;
  intention?: string | null;
  diaspora?: string | null;
}

export interface LoveQuestionnaireSuggestions {
  goals?: LoveSuggestionGoal[];
  relationship?: 'serious';
  values?: LoveValueCode[];
  distance?: 'international';
}

function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘]/g, "'")
    .trim()
    .replace(/\s+/g, ' ');
}

const GENERAL_VALUE_MAP: Readonly<Record<string, LoveValueCode>> = {
  "famille d'abord": 'family',
  'ambition & reussite': 'ambition',
  independance: 'independence',
  liberte: 'freedom',
};

const CRITERIA_VALUE_MAP: Readonly<Record<string, LoveValueCode>> = {
  communication: 'communication',
  'respect mutuel': 'respect',
  'ambition commune': 'ambition',
  humour: 'humor',
  honnetete: 'honesty',
  autonomie: 'independence',
  'projet familial': 'family',
};

function mapValues(raw: readonly string[] | null | undefined, table: Readonly<Record<string, LoveValueCode>>): LoveValueCode[] {
  const out: LoveValueCode[] = [];
  for (const item of raw ?? []) {
    if (typeof item !== 'string') continue;
    const key = normalizeText(item);
    const code = (LOVE_VALUES as readonly string[]).includes(key) ? (key as LoveValueCode) : table[key];
    if (code && !NON_MATCHING_VALUES.includes(code) && !out.includes(code)) out.push(code);
  }
  return out;
}

/** Libellés généraux du profil → codes Love fermés (fallback sans questionnaire Love). */
export function canonicalizeGeneralValues(raw: readonly string[] | null | undefined): LoveValueCode[] {
  return mapValues(raw, GENERAL_VALUE_MAP);
}

/** Critères essentiels généraux → suggestions Q3 uniquement (jamais valuesHard). */
export function suggestLoveValuesFromCriteria(raw: readonly string[] | null | undefined): LoveValueCode[] {
  return mapValues(raw, CRITERIA_VALUE_MAP);
}

/**
 * Repli souple sans questionnaire Love : valeurs générales canonisées + critères
 * essentiels canonisés, dédupliqués dans l'ordre d'apparition. Toujours des valeurs
 * souples — aucun appelant ne doit en déduire des `hardValues`.
 */
export function canonicalizeGeneralProfileValues(
  values: readonly string[] | null | undefined,
  criteria: readonly string[] | null | undefined,
): LoveValueCode[] {
  return [...new Set([...canonicalizeGeneralValues(values), ...suggestLoveValuesFromCriteria(criteria)])];
}

/**
 * Suggestions de pré-remplissage issues du seul profil de la personne connectée.
 * `intention='marriage'` est la seule correspondance non ambiguë vers serious ;
 * `diaspora='yes'` suggère seulement une distance internationale. Tout le reste
 * (seeking, preference, familyQuiz, situation, occupation, résidence) est ignoré.
 */
export function loveQuestionnaireSuggestions(input: GeneralProfileForLoveSuggestions): LoveQuestionnaireSuggestions {
  const values = [...new Set([...suggestLoveValuesFromCriteria(input.criteria), ...canonicalizeGeneralValues(input.values)])].slice(0, 5);
  return {
    ...(input.intention === 'marriage' ? { goals: ['serious'] as LoveSuggestionGoal[], relationship: 'serious' as const } : {}),
    ...(values.length > 0 ? { values } : {}),
    ...(input.diaspora === 'yes' ? { distance: 'international' as const } : {}),
  };
}
