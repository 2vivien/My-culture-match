import { defaultOnboardingData, type OnboardingData } from './onboarding.schemas';

// v2 : les brouillons v1 (créés quand l'onboarding s'imposait aux comptes
// existants) sont ignorés - seul un brouillon commencé pendant l'inscription
// dans ce navigateur peut rouvrir l'onboarding.
export const ONBOARDING_DRAFT_KEY = 'mcm-onboarding-draft:v2';
export const ONBOARDING_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface OnboardingDraft {
  email: string;
  step: number;
  acceptedTerms: boolean;
  formData: OnboardingData;
}

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asTextList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function clearDraftSilently(): void {
  try {
    window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
}

export function loadOnboardingDraft(expectedEmail?: string): OnboardingDraft | null {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;

    const parsed = asRecord(JSON.parse(raw) as unknown);
    const savedAt = parsed?.savedAt;
    if (!parsed || typeof savedAt !== 'number' || !Number.isFinite(savedAt)) {
      clearDraftSilently();
      return null;
    }
    if (savedAt > Date.now() || Date.now() - savedAt > ONBOARDING_DRAFT_TTL_MS) {
      clearDraftSilently();
      return null;
    }

    const draftEmail = normalizeEmail(parsed.email);
    const expected = normalizeEmail(expectedEmail);
    if (draftEmail && expected && draftEmail !== expected) return null;

    const data = asRecord(parsed.formData) ?? {};
    const roots = asRecord(data.roots) ?? {};
    const occupation = asRecord(data.occupation) ?? {};
    const rawStep = typeof parsed.step === 'number' && Number.isFinite(parsed.step) ? Math.floor(parsed.step) : 1;

    return {
      email: draftEmail,
      step: Math.min(6, Math.max(1, rawStep)),
      acceptedTerms: parsed.acceptedTerms === true,
      formData: {
        intention: asText(data.intention),
        gender: asText(data.gender),
        seeking: asText(data.seeking),
        name: asText(data.name),
        username: asText(data.username),
        birthdate: asText(data.birthdate),
        age: typeof data.age === 'number' && Number.isFinite(data.age) ? data.age : defaultOnboardingData.age,
        avatarSeed: asText(data.avatarSeed),
        roots: {
          country: asText(roots.country),
          region: asText(roots.region),
          ethnicity: asText(roots.ethnicity),
          village: asText(roots.village),
        },
        occupation: {
          domain: asText(occupation.domain),
          title: asText(occupation.title),
        },
        values: asTextList(data.values),
        languages: asTextList(data.languages),
        preference: asText(data.preference),
        diaspora: asText(data.diaspora),
        familyQuiz: asText(data.familyQuiz),
        situation: asText(data.situation),
        criteria: asTextList(data.criteria),
        bio: asText(data.bio),
      },
    };
  } catch {
    return null;
  }
}

export function saveOnboardingDraft(
  step: number,
  acceptedTerms: boolean,
  formData: OnboardingData,
  email?: string
): void {
  try {
    window.localStorage.setItem(
      ONBOARDING_DRAFT_KEY,
      JSON.stringify({ savedAt: Date.now(), email: normalizeEmail(email), step, acceptedTerms, formData })
    );
  } catch {
    // The onboarding remains usable when browser storage is unavailable.
  }
}

export function clearOnboardingDraft(): void {
  clearDraftSilently();
}
