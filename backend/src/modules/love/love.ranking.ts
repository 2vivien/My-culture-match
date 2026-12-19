/** Orchestration commune du ranking V2 : chargement viewer, scores, MMR, DTO. */
import { eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { getConsentSettings } from '../consent/consent.service';
import { AppError } from '../../shared/utils/AppError';
import { assertLoveAdultUser } from './love.admissibility';
import { loveTokens } from './love.breakdown';
import { toLoveFeatures } from './love.features';
import { haversineKm } from './love.math';
import { EMPTY_PAIR_CONTEXT } from './love.pair-signals';
import { canonicalizeGeneralProfileValues } from './love.profile-bridge';
import { getLoveProfileAnswers } from './love.profile.service';
import { computeAge } from './love.rules';
import { rerank, type Rankable } from './love.rerank';
import { scorePair } from './love.reciprocity';
import type { LoveCandidateRow } from './love.retrieval';
import type { LoveCandidateDto, LoveFeatures, LoveSharedOrigin, PairContext, PairScore } from './love.types';

export interface LoveViewer { row: LoveCandidateRow; features: LoveFeatures; enabled: boolean }
export interface RankedEntry { row: LoveCandidateRow; features: LoveFeatures; score: PairScore }

export async function loadViewer(userId: string): Promise<LoveViewer> {
  await assertLoveAdultUser(userId);
  const [row] = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
    bio: schema.users.bio, location: schema.users.location, country: schema.users.country,
    internalCountry: schema.users.country, gender: schema.users.gender,
    birthdate: schema.users.birthdate, latitude: schema.users.latitude, longitude: schema.users.longitude,
    locationSharingEnabled: schema.users.locationSharingEnabled, values: schema.users.values,
    criteria: schema.users.criteria, languages: schema.users.languages,
    ethnicity: schema.users.ethnicity, region: schema.users.region, village: schema.users.village,
    residenceCountry: schema.users.residenceCountry, residenceRegion: schema.users.residenceRegion,
    residenceCity: schema.users.residenceCity, residenceSource: schema.users.residenceSource,
    situation: schema.users.situation,
  }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!row) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  const answers = await getLoveProfileAnswers(userId);
  const consent = await getConsentSettings(userId);
  return { row, features: toLoveFeatures(row, answers), enabled: consent.loveEnabled };
}

export function rankPool(
  viewer: LoveFeatures, rows: LoveCandidateRow[], profiles: Map<string, unknown>,
  k: number, lambda: number, maxPerCountry: number, maxPerGoal: number,
  contexts: Map<string, PairContext> | null = null,
  keywordLifestyle: readonly string[] = [],
): RankedEntry[] {
  const entries = rows.map((row) => {
    const features = toLoveFeatures(row, profiles.get(row.id));
    const context = contexts?.get(row.id) ?? EMPTY_PAIR_CONTEXT;
    return { row, features, score: scorePair(viewer, features, context, keywordLifestyle) };
  });
  const rankables: Rankable[] = entries.map((e) => ({
    id: e.row.id, p: e.score.p, confidence: e.score.confidence, reciprocity: e.score.reciprocity,
    complete: e.features.completed ? 1 : 0, tokens: loveTokens(e.features),
    country: e.features.country, goal: e.features.goal,
  }));
  const selected = rerank(rankables, k, lambda, maxPerCountry, maxPerGoal);
  const byId = new Map(entries.map((e) => [e.row.id, e]));
  return selected.flatMap((r) => { const entry = byId.get(r.id); return entry ? [entry] : []; });
}

/** Origines réellement en commun : égalité stricte des déclarations normalisées, affichage de la valeur originale du candidat (country déjà masqué si besoin). */
export function sharedOriginOf(viewer: LoveFeatures, candidateFeatures: LoveFeatures, row: { country: string | null; region?: string | null; village?: string | null; ethnicity?: string | null }): LoveSharedOrigin | undefined {
  const sameCtx = (a?: string | null, b?: string | null) => !!a && a === b;
  const viewerCtx = viewer.declaredContext;
  const candCtx = candidateFeatures.declaredContext;
  const origin: LoveSharedOrigin = {};
  if (candidateFeatures.country && viewer.country && candidateFeatures.country === viewer.country && row.country) origin.country = row.country;
  if (sameCtx(candCtx?.region, viewerCtx?.region) && row.region?.trim()) origin.region = row.region.trim();
  if (sameCtx(candCtx?.village, viewerCtx?.village) && row.village?.trim()) origin.city = row.village.trim();
  if (sameCtx(candCtx?.ethnicity, viewerCtx?.ethnicity) && row.ethnicity?.trim()) origin.ethnicity = row.ethnicity.trim();
  return Object.keys(origin).length ? origin : undefined;
}

export function candidateDto(row: LoveCandidateRow, score: PairScore, viewer: LoveFeatures, candidateFeatures?: LoveFeatures): LoveCandidateDto {
  const candidateValues = candidateFeatures?.values ?? canonicalizeGeneralProfileValues(row.values, row.criteria);
  // Distance affichée seulement si les deux positions GPS partagées existent ; jamais déduite du pays.
  const distance = viewer.position && candidateFeatures?.position
    ? haversineKm(viewer.position.latitude, viewer.position.longitude, candidateFeatures.position.latitude, candidateFeatures.position.longitude)
    : null;
  const origin = candidateFeatures ? sharedOriginOf(viewer, candidateFeatures, row) : undefined;
  return {
    id: row.id, name: row.name, username: row.username, avatar: row.avatar, bio: row.bio,
    location: row.location, country: row.country, gender: row.gender,
    age: computeAge(row.birthdate), matchScore: score.ui,
    sharedValues: candidateValues.filter((v) => viewer.values.includes(v)),
    sharedLanguages: (candidateFeatures?.languages ?? []).filter((l) => viewer.languages.some((v) => v.toLowerCase() === l.toLowerCase())),
    ...(origin ? { sharedOrigin: origin } : {}),
    ...(score.astro ? { astro: score.astro } : {}),
    ...(distance != null ? { distanceKm: Math.round(distance * 10) / 10 } : {}),
  };
}
