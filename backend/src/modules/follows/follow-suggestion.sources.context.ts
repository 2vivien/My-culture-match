import { and, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { locationAudience, userLocationSettings } from '../location/location.schema';
import { blockedBetween, boundingBox, friendsOfFriendsIds, mutualFollowIds } from '../location/location.service';
import { haversineKm } from '../users/users.service';
import { evaluateNearbyCandidate, NEARBY_RADIUS_KM } from '../location/location.nearby.filter';
import { LIMITS } from './follow-suggestion.constants';

const DAY_MS = 86400000;

/** S5 — proximité autorisée : bounding box indexé + evaluateNearbyCandidate, distance serveur only. */
export async function nearbySources(
  viewerId: string,
  latitude: number | null,
  longitude: number | null,
  sharingEnabled: boolean,
): Promise<Map<string, number>> {
  if (!sharingEnabled || latitude === null || longitude === null) return new Map();
  const [friends, blocked] = await Promise.all([mutualFollowIds(viewerId), blockedBetween(viewerId)]);
  const fof = await friendsOfFriendsIds(friends, viewerId);
  const box = boundingBox(latitude, longitude, NEARBY_RADIUS_KM);
  const rows = await db.select({
    id: schema.users.id, latitude: schema.users.latitude, longitude: schema.users.longitude,
    locationUpdatedAt: schema.users.locationUpdatedAt,
    visibility: userLocationSettings.visibility, audienceMode: userLocationSettings.audienceMode,
    ghost: userLocationSettings.ghostMode, expiresAt: userLocationSettings.expiresAt,
  }).from(schema.users).leftJoin(userLocationSettings, eq(userLocationSettings.userId, schema.users.id))
    .where(and(
      eq(schema.users.profileCompleted, true), eq(schema.users.locationSharingEnabled, true),
      gte(schema.users.latitude, box.minLat), lte(schema.users.latitude, box.maxLat),
      gte(schema.users.longitude, box.minLon), lte(schema.users.longitude, box.maxLon),
    )).limit(LIMITS.nearbyRows);
  if (rows.length === 0) return new Map();
  const listed = await db.select({ ownerId: locationAudience.ownerId }).from(locationAudience)
    .where(and(eq(locationAudience.memberId, viewerId), inArray(locationAudience.ownerId, rows.map((r) => r.id))));
  const listedByIds = new Set(listed.map((r) => r.ownerId));
  const visible: Array<{ id: string; distance: number }> = [];
  for (const row of rows) {
    const distance = row.latitude === null || row.longitude === null
      ? Number.POSITIVE_INFINITY
      : haversineKm(latitude, longitude, row.latitude, row.longitude);
    const decision = evaluateNearbyCandidate(viewerId, row, {
      friendIds: friends, friendOfFriendIds: fof, blockedIds: blocked, listedByIds,
    }, distance);
    if (decision.visible) visible.push({ id: row.id, distance });
  }
  return new Map(visible.sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : 1))
    .slice(0, LIMITS.nearbyKept).map((item) => [item.id, item.distance]));
}

/** S6 — événements actifs des 30 derniers jours auxquels le lecteur a RSVPé (going/interested). */
export async function eventSources(viewerId: string, now: number): Promise<Map<string, number>> {
  const mine = await db.select({ eventId: schema.eventRsvps.eventId }).from(schema.eventRsvps)
    .innerJoin(schema.events, eq(schema.events.id, schema.eventRsvps.eventId))
    .where(and(
      eq(schema.eventRsvps.userId, viewerId),
      inArray(schema.eventRsvps.status, ['going', 'interested']),
      eq(schema.events.status, 'active'),
      gte(schema.events.createdAt, new Date(now - 30 * DAY_MS)),
    )).limit(LIMITS.events);
  if (mine.length === 0) return new Map();
  const rows = await db.select({ userId: schema.eventRsvps.userId, eventId: schema.eventRsvps.eventId })
    .from(schema.eventRsvps)
    .where(and(inArray(schema.eventRsvps.eventId, mine.map((r) => r.eventId)), ne(schema.eventRsvps.userId, viewerId)))
    .limit(LIMITS.events);
  const byUser = new Map<string, Set<string>>();
  for (const row of rows) {
    const events = byUser.get(row.userId) ?? new Set<string>();
    events.add(row.eventId);
    byUser.set(row.userId, events);
  }
  return new Map([...byUser].map(([id, events]) => [id, events.size]));
}
