/**
 * #349-b — Extraction des valeurs d'onboarding à proposer. Zone LLM : ne produit que des
 * propositions validées par Zod ; aucune écriture, ni dans `users` ni ailleurs. Sans modèle
 * utilisable, des règles simples prennent le relais (confiance plafonnée).
 */
import { z } from 'zod';
import { createStructuredLlm, resolveAiConfig } from '../../infrastructure/ai/config';
import { ONBOARDING_INTENT_PROMPT_VERSION, ONBOARDING_INTENT_SYSTEM_PROMPT } from '../../infrastructure/ai/prompts/onboarding-intent.v1';
import type { LlmError, StructuredLlm } from '../../infrastructure/ai/structured-llm';

export const ONBOARDING_FIELDS = ['gender', 'intention', 'languages', 'rootsCountry'] as const;
export type OnboardingField = (typeof ONBOARDING_FIELDS)[number];
export const ONBOARDING_SCHEMA_VERSION = 1;
const DETERMINISTIC_CONFIDENCE = 0.5;
const MAX_TURNS = 12;

export const onboardingProposalsSchema = z.object({
  gender: z.enum(['male', 'female', 'non-binary', 'prefer-not-to-say']).optional(),
  intention: z.enum(['dating', 'friendship', 'networking', 'marriage', 'mentorship']).optional(),
  languages: z.array(z.string().trim().min(2).max(40)).min(1).max(5).optional(),
  rootsCountry: z.string().trim().min(2).max(80).optional(),
}).strict();
export type OnboardingProposals = z.infer<typeof onboardingProposalsSchema>;

const extractionSchema = z.object({
  proposals: onboardingProposalsSchema,
  fields: z.array(z.object({ field: z.string(), provenance: z.enum(['explicit', 'inference']), confidence: z.number().min(0).max(1) }).strict()).max(10),
}).strict();

export type OnboardingFieldMeta = { field: OnboardingField; provenance: 'explicit' | 'inference'; confidence: number };
export type OnboardingExtraction = {
  proposals: OnboardingProposals;
  fields: OnboardingFieldMeta[];
  meta: { provider: string; model: string; promptVersion: string; schemaVersion: number; degraded: boolean; error?: LlmError['kind'] };
};

const LANGUAGES: Record<string, string> = {
  français: 'Français', francais: 'Français', anglais: 'Anglais', espagnol: 'Espagnol', arabe: 'Arabe', portugais: 'Portugais',
  allemand: 'Allemand', italien: 'Italien', wolof: 'Wolof', bambara: 'Bambara', soninké: 'Soninké', peul: 'Peul', fon: 'Fon',
  yoruba: 'Yoruba', lingala: 'Lingala', swahili: 'Swahili', haoussa: 'Haoussa', ewe: 'Ewe', éwé: 'Ewe', créole: 'Créole', kabyle: 'Kabyle',
};
const COUNTRIES = ['Sénégal', 'Mali', 'Bénin', 'Togo', 'Côte d’Ivoire', 'Cameroun', 'Congo', 'Gabon', 'Guinée', 'Burkina Faso', 'Niger', 'Nigeria', 'Ghana',
  'Maroc', 'Algérie', 'Tunisie', 'Haïti', 'France', 'Belgique', 'Canada', 'Madagascar', 'Comores', 'Mauritanie', 'Tchad', 'Rwanda', 'Burundi'];
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'");

/** Règles : uniquement des formulations explicites à la première personne. */
export function deterministicOnboardingParse(text: string): OnboardingProposals {
  const t = fold(text);
  const out: OnboardingProposals = {};
  if (/\bje suis (une )?(femme|fille)\b/.test(t)) out.gender = 'female';
  else if (/\bje suis (un )?(homme|garcon|mec)\b/.test(t)) out.gender = 'male';
  else if (/\bje suis non[- ]?binaire\b/.test(t)) out.gender = 'non-binary';
  if (/\b(me marier|mariage|union serieuse)\b/.test(t)) out.intention = 'marriage';
  else if (/\b(mentor|mentorat)\b/.test(t)) out.intention = 'mentorship';
  else if (/\b(reseau|networking|contacts pro)\b/.test(t)) out.intention = 'networking';
  else if (/\b(amities?|des amis|amis)\b/.test(t)) out.intention = 'friendship';
  else if (/\b(rencontres?|l'amour|relation amoureuse)\b/.test(t)) out.intention = 'dating';
  if (/\b(je parle|langues?|parle aussi)\b/.test(t)) {
    const langs = [...new Set(Object.entries(LANGUAGES).filter(([k]) => new RegExp(`\\b${fold(k)}\\b`).test(t)).map(([, v]) => v))].slice(0, 5);
    if (langs.length > 0) out.languages = langs;
  }
  const origin = t.match(/\b(?:je viens|originaire|mes origines sont|mes racines sont|je suis ne)\b[^.!?\n]{0,40}/)?.[0];
  if (origin) {
    const country = COUNTRIES.find((c) => origin.includes(fold(c)));
    if (country) out.rootsCountry = country;
  }
  return out;
}

const presentFields = (p: OnboardingProposals) => ONBOARDING_FIELDS.filter((f) => p[f] !== undefined);

export interface OnboardingExtractor { extract(userTurns: string[]): Promise<OnboardingExtraction> }

export function createOnboardingExtractor(llm: StructuredLlm | null, timeoutMs: number): OnboardingExtractor {
  return {
    async extract(userTurns) {
      const text = userTurns.slice(-MAX_TURNS).join('\n');
      const base = { promptVersion: ONBOARDING_INTENT_PROMPT_VERSION, schemaVersion: ONBOARDING_SCHEMA_VERSION };
      const fallback = (error?: LlmError['kind'], source = { provider: 'deterministic', model: 'rules' }): OnboardingExtraction => {
        const proposals = deterministicOnboardingParse(text);
        return {
          proposals,
          fields: presentFields(proposals).map((field) => ({ field, provenance: 'explicit', confidence: DETERMINISTIC_CONFIDENCE })),
          meta: { ...source, ...base, degraded: Boolean(error), ...(error ? { error } : {}) },
        };
      };
      if (!llm) return fallback();
      const source = { provider: llm.provider, model: llm.model };
      const result = await llm.complete({ schemaName: 'onboarding_intent', system: ONBOARDING_INTENT_SYSTEM_PROMPT, user: text, timeoutMs });
      if (!result.ok) {
        if (result.error.kind === 'refusal') return { proposals: {}, fields: [], meta: { ...source, ...base, degraded: true, error: 'refusal' } };
        return fallback(result.error.kind, source);
      }
      const parsed = extractionSchema.safeParse(result.json);
      if (!parsed.success) return fallback('invalid_output', source);
      const declared = new Map(parsed.data.fields.map((f) => [f.field, f]));
      return {
        proposals: parsed.data.proposals,
        fields: presentFields(parsed.data.proposals).map((field) => ({
          field, provenance: declared.get(field)?.provenance ?? 'inference', confidence: declared.get(field)?.confidence ?? 0.5,
        })),
        meta: { ...source, ...base, degraded: false },
      };
    },
  };
}

export function extractOnboardingProposals(userTurns: string[]): Promise<OnboardingExtraction> {
  const config = resolveAiConfig();
  return createOnboardingExtractor(createStructuredLlm(config), config?.timeoutMs ?? 8000).extract(userTurns);
}
