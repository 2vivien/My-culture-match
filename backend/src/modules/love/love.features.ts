/**
 * Projection DB → LoveFeatures (spec §3.1 / G2).
 * Exceptions internes, jamais exposées par le DTO ni les raisons :
 * le pays brut (`internalCountry`, critère explicite/quota) et le contexte déclaré
 * normalisé (`declaredContext` : origine, résidence, situation) pour le score culturel.
 * `situationDetails` (données de tiers), `roots`, la résidence détectée par IP comme
 * preuve, la profession et les préférences brutes ne sont jamais lus ici.
 */
import { natalChart, type AstrologyChart } from './love.astro';
import { loveProfileSchema, matchingSignals, profileSearchDefaults, NON_MATCHING_VALUES, type LoveProfileAnswers } from './love.profile';
import { canonicalizeGeneralProfileValues } from './love.profile-bridge';
import { computeAge } from './love.rules';
import type { Goal, LoveCommunication, LoveConflictStyle, LoveDeclaredContext, LoveFeatures, LoveGoal } from './love.types';

export interface LoveFeatureSource {
  id: string;
  values: string[] | null;
  criteria?: string[] | null;
  languages: string[] | null;
  birthdate: Date | null;
  latitude: number | null;
  longitude: number | null;
  locationSharingEnabled: boolean;
  gender: string | null;
  country: string | null; // déjà masqué (affichage/DTO)
  /** Pays brut réservé au moteur ; `undefined` (fixtures anciennes) = repli sur `country`. */
  internalCountry?: string | null;
  /** Contexte déclaré interne (optionnel pour rétrocompat des fixtures). */
  ethnicity?: string | null;
  region?: string | null;
  village?: string | null;
  residenceCountry?: string | null;
  residenceRegion?: string | null;
  residenceCity?: string | null;
  residenceSource?: string | null;
  situation?: string | null;
}

export function normalized(value: string | null | undefined): string {
  return (value ?? '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Clé d'égalité stricte du contexte déclaré : trim, espaces collapsés, vide/`spirituality` → null. */
function exactKey(value: string | null | undefined): string | null {
  const v = normalized(value).replace(/[’‘]/g, "'").trim().replace(/\s+/g, ' ');
  return v.length > 0 && !NON_MATCHING_VALUES.includes(v) ? v : null;
}

function declaredContextOf(source: LoveFeatureSource): LoveDeclaredContext | null {
  const ctx: LoveDeclaredContext = {
    ethnicity: exactKey(source.ethnicity),
    region: exactKey(source.region),
    village: exactKey(source.village),
    residenceCountry: exactKey(source.residenceCountry),
    residenceRegion: exactKey(source.residenceRegion),
    residenceCity: exactKey(source.residenceCity),
    residenceSource: source.residenceSource === 'user' || source.residenceSource === 'ip' ? source.residenceSource : null,
    situation: exactKey(source.situation),
  };
  return Object.values(ctx).some((v) => v !== null) ? ctx : null;
}

/**
 * Thème natal calculé dans le moteur depuis la seule date de naissance déjà connue du profil :
 * l'utilisateur n'a aucune question astro à répondre (ni heure, ni lieu, ni opt-in demandé —
 * les gens ne connaissent souvent pas leur heure de naissance). Sans heure déclarée, l'instant
 * retenu est midi UTC du jour de naissance : planètes et signes restent valides, ascendant et
 * maisons restent null (ils exigeraient heure + lieu). Une ancienne préférence `enabled:false`
 * stockée est respectée ; une ancienne heure/lieu stockés sont honorés s'ils existent déjà.
 * Sans date de naissance : null — jamais de thème inventé.
 */
function astroChart(profile: LoveProfileAnswers | null, birthdate: Date | null): AstrologyChart | null {
  const astro = profile?.astrology;
  if (astro?.enabled === false || !birthdate || !Number.isFinite(birthdate.getTime())) return null;
  const instant = new Date(birthdate.getTime());
  if (astro?.birthTime) {
    const [hh, mm] = astro.birthTime.split(':').map(Number);
    instant.setUTCHours(hh ?? 0, mm ?? 0, 0, 0);
  } else {
    instant.setUTCHours(12, 0, 0, 0);
  }
  return natalChart(instant, astro?.birthLatitude ?? null, astro?.birthLongitude ?? null);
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
  // Sans questionnaire Love valide : seuls les libellés généraux exactement
  // équivalents entrent dans le scoring ; aucun libellé inconnu n'est deviné.
  // Les critères essentiels généraux suivent la même table fermée, en repli souple uniquement.
  const values = signals ? clean(signals.values) : canonicalizeGeneralProfileValues(source.values, source.criteria);
  // Rétrocompat : sans qualification explicite dans le profil, toutes les valeurs restent dures
  // (comportement historique inchangé). Sinon on persiste exactement les listes déclarées.
  const hardValues = signals?.hardValues !== undefined ? clean(signals.hardValues) : (signals ? values : []);
  const softValues = signals?.softValues !== undefined ? clean(signals.softValues) : undefined;
  const hasPosition = source.locationSharingEnabled
    && source.latitude !== null && source.longitude !== null
    && Number.isFinite(source.latitude) && Number.isFinite(source.longitude);
  const declaredContext = declaredContextOf(source);
  return {
    id: source.id,
    values,
    hardValues,
    ...(softValues !== undefined ? { softValues } : {}),
    lifestyle: clean(signals?.lifestyle),
    ...(signals?.lifestyleShared !== undefined ? { lifestyleShared: clean(signals.lifestyleShared) } : {}),
    ...(signals?.lifestylePersonal !== undefined ? { lifestylePersonal: clean(signals.lifestylePersonal) } : {}),
    ...(signals?.communication !== undefined ? { communication: signals.communication } : {}),
    ...(signals?.conflictStyle !== undefined ? { conflictStyle: signals.conflictStyle } : {}),
    astro: astroChart(profile, source.birthdate),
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
    country: normalized(source.internalCountry !== undefined ? source.internalCountry : source.country) || null,
    ...(declaredContext ? { declaredContext } : {}),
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

const COMMUNICATIONS: readonly LoveCommunication[] = ['frequent', 'daily', 'weekly', 'spontaneous', 'none'];
const CONFLICT_STYLES: readonly LoveConflictStyle[] = ['immediate', 'distance', 'reflect', 'written', 'depends'];

/**
 * Préférences déclarées explicites de la demande (communication, désaccord) : elles priment
 * sur celles du profil, côté demandeur uniquement, comme `withSearchGoal`. Signal souple
 * du classement (composante communication), jamais un filtre dur.
 */
export function withSearchPreferences(
  features: LoveFeatures,
  prefs?: { communication?: LoveCommunication; conflictStyle?: LoveConflictStyle },
): LoveFeatures {
  let out = features;
  if (prefs?.communication && COMMUNICATIONS.includes(prefs.communication)) out = { ...out, communication: prefs.communication };
  if (prefs?.conflictStyle && CONFLICT_STYLES.includes(prefs.conflictStyle)) out = { ...out, conflictStyle: prefs.conflictStyle };
  return out;
}
