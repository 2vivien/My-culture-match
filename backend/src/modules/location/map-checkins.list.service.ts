import { and, desc, eq, gt, gte, inArray, lte } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { boundingBox, blockedBetween, mutualFollowIds } from './location.service';
import { closeFriends, mapCheckins } from './location.schema';
import type { CheckinQuery } from './map-checkins.schemas';
import { checkinVisible, toCheckinDto, type CheckinRow } from './map-checkins.policy';

const MAX_CHECKINS = 200;
const fields = {
  userId: mapCheckins.userId, note: mapCheckins.note, noteExpiresAt: mapCheckins.noteExpiresAt, latitude: mapCheckins.latitude,
  longitude: mapCheckins.longitude, visibility: mapCheckins.visibility,
  expiresAt: mapCheckins.expiresAt, updatedAt: mapCheckins.updatedAt,
  name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
};

/** Expiration filtrée en SQL avant tout : la purge n'est jamais une condition de sécurité. */
export async function listCheckins(viewerId: string, query: CheckinQuery): Promise<{ checkins: ReturnType<typeof toCheckinDto>[] }> {
  const { minLat, maxLat, minLon, maxLon } = boundingBox(query.lat, query.lon, query.radiusKm);
  const rows: CheckinRow[] = await db.select(fields).from(mapCheckins)
    .innerJoin(schema.users, eq(schema.users.id, mapCheckins.userId))
    .where(and(
      gt(mapCheckins.expiresAt, new Date()),
      gte(mapCheckins.latitude, minLat), lte(mapCheckins.latitude, maxLat),
      gte(mapCheckins.longitude, minLon), lte(mapCheckins.longitude, maxLon),
    ))
    .orderBy(desc(mapCheckins.updatedAt)).limit(MAX_CHECKINS);

  // Gates applicatives en batch, AVANT sérialisation : une révocation est immédiate.
  const others = rows.filter((r) => r.userId !== viewerId);
  const [friendIds, blockedIds, listed]: [Set<string>, Set<string>, Array<{ ownerId: string }>] = others.length > 0 ? await Promise.all([
    mutualFollowIds(viewerId),
    blockedBetween(viewerId),
    db.select({ ownerId: closeFriends.ownerId }).from(closeFriends).where(and(
      eq(closeFriends.memberId, viewerId),
      inArray(closeFriends.ownerId, [...new Set(others.map((r) => r.userId))]),
    )),
  ]) : [new Set<string>(), new Set<string>(), []];
  const gates = { friendIds, blockedIds, audienceOwnerIds: new Set(listed.map((r) => r.ownerId)) };
  return { checkins: rows.filter((r) => checkinVisible(viewerId, r, gates)).map((r) => toCheckinDto(r, viewerId)) };
}

/** `/me` : présence active uniquement ; expire immédiatement sans attendre la purge. */
export async function getMyCheckin(userId: string): Promise<{ checkin: ReturnType<typeof toCheckinDto> | null }> {
  const [row] = await db.select(fields).from(mapCheckins)
    .innerJoin(schema.users, eq(schema.users.id, mapCheckins.userId))
    .where(and(eq(mapCheckins.userId, userId), gt(mapCheckins.expiresAt, new Date()))).limit(1);
  return { checkin: row ? toCheckinDto(row, userId) : null };
}
