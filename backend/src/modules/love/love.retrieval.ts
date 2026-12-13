/**
 * Retrieval Love borné (spec A6, #363) : fenêtre de RETRIEVAL_WINDOW candidats lue par
 * l'index PK (points de départ déterministes par viewer/jour), puis tri md5 en mémoire
 * dans la fenêtre et LIMIT 300. Coût indépendant de la taille de la base ; même
 * viewer + même jour UTC ⇒ même fenêtre et même ordre.
 */
import { createHash } from 'node:crypto';
import { and, asc, eq, gte, isNull, lt } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import type { LoveFeatureSource } from './love.features';
import { RETRIEVAL_OVERFETCH, RETRIEVAL_SQL_LIMIT, RETRIEVAL_WINDOW } from './love.config';
import { utcDayStamp } from './love.quota';

export interface LoveCandidateRow extends LoveFeatureSource {
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
}

const CANDIDATE_COLUMNS = {
  id: schema.users.id,
  name: schema.users.name,
  username: schema.users.username,
  avatar: schema.users.avatar,
  bio: schema.users.bio,
  location: schema.users.location,
  country: schema.users.country,
  internalCountry: schema.users.country,
  gender: schema.users.gender,
  birthdate: schema.users.birthdate,
  latitude: schema.users.latitude,
  longitude: schema.users.longitude,
  locationSharingEnabled: schema.users.locationSharingEnabled,
  values: schema.users.values,
  criteria: schema.users.criteria,
  languages: schema.users.languages,
  ethnicity: schema.users.ethnicity,
  region: schema.users.region,
  village: schema.users.village,
  residenceCountry: schema.users.residenceCountry,
  residenceRegion: schema.users.residenceRegion,
  residenceCity: schema.users.residenceCity,
  residenceSource: schema.users.residenceSource,
  situation: schema.users.situation,
};

function md5Hex(input: string): string {
  return createHash('md5').update(input).digest('hex');
}

/** Clé de tri historique : md5(id || ':' || viewer || ':' || jour), identique au SQL PG. */
export function loveMd5Key(id: string, userId: string, day: string): string {
  return md5Hex(`${id}:${userId}:${day}`);
}

/** Point de départ déterministe de la rotation dans l'espace des ids (même viewer/jour ⇒ même départ). */
export function rotationStartId(userId: string, day: string): string {
  return md5Hex(`start:${userId}:${day}`);
}

function compareCodePoints(a: string, b: string): number {
  const pa = [...a];
  const pb = [...b];
  const n = Math.min(pa.length, pb.length);
  for (let i = 0; i < n; i += 1) {
    const diff = pa[i]!.codePointAt(0)! - pb[i]!.codePointAt(0)!;
    if (diff !== 0) return diff;
  }
  return pa.length - pb.length;
}

/**
 * Fusion des deux chunks de rotation (id >= start puis id < start, disjoints par
 * construction) : déduplique défensivement par id et borne à la fenêtre.
 */
export function mergeRotationChunks<T extends { id: string }>(
  first: readonly T[],
  second: readonly T[],
  windowSize: number,
): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const row of [...first, ...second]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    merged.push(row);
  }
  return merged.slice(0, windowSize);
}

/** Tri md5 croissant dans la fenêtre bornée, départage par id, puis LIMIT. */
export function rankWindowByMd5<T extends { id: string }>(
  rows: readonly T[],
  userId: string,
  day: string,
  limit: number,
): T[] {
  return rows
    .map((row) => ({ row, key: loveMd5Key(row.id, userId, day) }))
    .sort((x, y) => compareCodePoints(x.key, y.key) || compareCodePoints(x.row.id, y.row.id))
    .slice(0, limit)
    .map((entry) => entry.row);
}

async function fetchWindowChunk(start: string, ascendingFromStart: boolean, limit: number): Promise<LoveCandidateRow[]> {
  const bound = ascendingFromStart ? gte(schema.users.id, start) : lt(schema.users.id, start);
  return db.select(CANDIDATE_COLUMNS)
    .from(schema.users)
    .where(and(eq(schema.users.profileCompleted, true), isNull(schema.users.bannedAt), bound))
    .orderBy(asc(schema.users.id))
    .limit(limit);
}

/**
 * Fenêtre bornée par l'index PK à partir du départ déterministe du viewer, complétée
 * par rotation si le premier chunk n'est pas plein, puis tri md5 et LIMIT 300
 * AVANT exclusions aval. Même jour UTC + même viewer + même snapshot DB ⇒ même ordre ;
 * le cache love:candidates:{userId} (1 h) stabilise le DTO.
 */
export async function retrieveLovePool(userId: string, now: Date = new Date()): Promise<LoveCandidateRow[]> {
  const day = utcDayStamp(now);
  const start = rotationStartId(userId, day);
  const first = await fetchWindowChunk(start, true, RETRIEVAL_WINDOW);
  const second = first.length >= RETRIEVAL_WINDOW
    ? []
    : await fetchWindowChunk(start, false, RETRIEVAL_WINDOW - first.length);
  const rows = mergeRotationChunks(first, second, RETRIEVAL_WINDOW);
  return rankWindowByMd5(rows, userId, day, RETRIEVAL_SQL_LIMIT + RETRIEVAL_OVERFETCH);
}
