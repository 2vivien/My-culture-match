/**
 * Projection sûre DB → LoveFeatures (spec §3.1 / G2).
 * Aucun champ ethnie, région, résidence, situation amoureuse ne sort de ce module.
 */
import { loveProfileSchema, matchingSignals, profileSearchDefaults, NON_MATCHING_VALUES } from './love.profile';
import { computeAge } from './love.rules';
import type { Goal, LoveFeatures, LoveGoal } from './love.types';

export interface LoveFeatureSource {
  id: string;
  values: string[] | null;
  languages: string[] | null;
  birthdate: Date | null;
  latitude: number | null;
  longitude: number | null;
  locationSharingEnabled: boolean;
  gender: string | null;
  country: string | null; // déjà masqué
}

export function normalized(value: string | null | undefined): string {
  return (value ?? '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function clean(values: string[] | null | undefined): string[] {
  return (values ?? [])
    .map(normalized)
    .filter((v) => v.length > 0 && !NON_MATCHING_VALUES.includes(v));
}

export function toLoveFeatures(source: LoveFeatureSource, answers: unknown): LoveFeatures {
  const parsed = loveProfileSchema.safeParse(answers);
  const profile = parsed.success ? parsed.data : null;
  const signals = profile ? matchingSignals(profile) : null;
  const defaults = profile ? profileSearchDefaults(profile) : null;
  const values = clean(signals ? signals.values : source.values);
  // Rétrocompat : sans qualification explicite dans le profil, toutes les valeurs restent dures
  // (comportement historique inchangé). Sinon on persiste exactement les listes déclarées.
  const hardValues = signals?.hardValues !== undefined ? clean(signals.hardValues) : (signals ? values : []);
  const softValues = signals?.softValues !== undefined ? clean(signals.softValues) : undefined;
  const hasPosition = source.locationSharingEnabled
    && source.latitude !== null && source.longitude !== null
    && Number.isFinite(source.latitude) && Number.isFinite(source.longitude);
  return {
    id: source.id,
    values,
    hardValues,
    ...(softValues !== undefined ? { softValues } : {}),
    lifestyle: clean(signals?.lifestyle),
    languages: clean(source.languages),
    goal: (defaults?.relationshipGoal as Goal | undefined) ?? null,
    // Q1 projeté tel quel (vocabulaire fermé du schéma) ; aucun classement : la composante
    // goals du score lit ce champ, `relationship` (Q2) reste la seule source de `goal`.
    goals: (signals?.goals ?? []).filter((g): g is LoveGoal => (['serious', 'progressive', 'open', 'intercultural'] as string[]).includes(g)),
    intercultural: profile?.goals.includes('intercultural') ?? false,
    radiusKm: defaults?.distanceKm ?? null,
    position: hasPosition ? { latitude: source.latitude!, longitude: source.longitude! } : null,
    completed: profile !== null,
    age: computeAge(source.birthdate),
    gender: source.gender,
    country: normalized(source.country) || null,
  };
}

/** Le rayon saisi dans la requête prime sur celui du profil (A-side, §3.2). */
export function withSearchRadius(features: LoveFeatures, km?: number): LoveFeatures {
  return km !== undefined && Number.isFinite(km) && km > 0 ? { ...features, radiusKm: km } : features;
}

/**
 * L'objectif relationnel explicite de la demande prime sur celui du profil, côté demandeur
 * uniquement : le candidat garde le sien, donc `directedBA` et la réciprocité ne supposent
 * rien de sa part. `friendship` n'est pas un objectif Love et ne remplace rien (le V2 le
 * rejette en amont) ; `undefined` laisse le profil tel quel.
 */
export function withSearchGoal(
  features: LoveFeatures,
  goal?: 'serious' | 'casual' | 'open' | 'friendship',
): LoveFeatures {
  return goal === 'serious' || goal === 'casual' || goal === 'open' ? { ...features, goal } : features;
}
