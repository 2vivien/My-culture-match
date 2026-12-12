/** Retrieval SQL borné et déterministe (spec A6) : tri md5 côté PostgreSQL uniquement. */
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import type { LoveFeatureSource } from './love.features';
import { RETRIEVAL_OVERFETCH, RETRIEVAL_SQL_LIMIT } from './love.config';
import { utcDayStamp } from './love.quota';

export interface LoveCandidateRow extends LoveFeatureSource {
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
}

/**
 * LIMIT 200 + 100 = 300 AVANT exclusions. Même jour UTC + même viewer + même snapshot DB
 * ⇒ même ordre ; le cache love:candidates:{userId} (1 h) stabilise le DTO.
 */
export async function retrieveLovePool(userId: string, now: Date = new Date()): Promise<LoveCandidateRow[]> {
  const day = utcDayStamp(now);
  return db.select({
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
  })
    .from(schema.users)
    .where(and(eq(schema.users.profileCompleted, true), isNull(schema.users.bannedAt)))
    .orderBy(sql`md5(${schema.users.id} || ':' || ${userId} || ':' || ${day}) ASC`)
    .limit(RETRIEVAL_SQL_LIMIT + RETRIEVAL_OVERFETCH);
}
