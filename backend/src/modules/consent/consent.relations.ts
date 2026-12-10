import { and, eq, inArray } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { haversineKm } from '../users/users.service';
import { CONSENT_RELATION_LIMIT } from './consent.constants';
import { relationFlagsFor, type RelationFlags } from './consent.policy';
import type { ConsentSettings } from './consent.schema';

export interface RelationContext {
  settings: ReadonlyMap<string, ConsentSettings>;
  flagsFor: (id: string) => RelationFlags;
}

/** Relations et réglages d'un ensemble de cibles en un nombre FIXE de requêtes (jamais de N+1). */
export async function relationContext(viewerId: string, targetIds: readonly string[]): Promise<RelationContext> {
  const ids = [...new Set(targetIds)].filter((id) => id !== viewerId);
  if (ids.length === 0) {
    return { settings: new Map(), flagsFor: () => ({ friend: false, fof: false, nearby: false }) };
  }
  // Borne proportionnelle au nombre de cibles : aucune troncature des réglages, même pour les listes Love > 300.
  const targetLimit = ids.length + 1;
  const [settingsRows, outgoing, incoming, positions] = await Promise.all([
    db.select().from(schema.consentSettings).where(inArray(schema.consentSettings.userId, ids)).limit(targetLimit),
    db.select({ id: schema.follows.followingId }).from(schema.follows)
      .where(and(eq(schema.follows.followerId, viewerId), eq(schema.follows.status, 'ACCEPTED')))
      .limit(targetLimit),
    db.select({ id: schema.follows.followerId }).from(schema.follows)
      .where(and(eq(schema.follows.followingId, viewerId), eq(schema.follows.status, 'ACCEPTED')))
      .limit(targetLimit),
    db.select({ id: schema.users.id, latitude: schema.users.latitude, longitude: schema.users.longitude })
      .from(schema.users).where(inArray(schema.users.id, [viewerId, ...ids])).limit(targetLimit),
  ]);
  const following = new Set(outgoing.map((r) => r.id));
  const followers = new Set(incoming.map((r) => r.id));
  const friends = new Set([...following].filter((id) => followers.has(id)));
  const friendsOfFriends = new Set<string>();
  if (friends.size > 0) {
    const second = await db.select({ followingId: schema.follows.followingId }).from(schema.follows)
      .where(and(eq(schema.follows.status, 'ACCEPTED'), inArray(schema.follows.followerId, [...friends])))
      .limit(CONSENT_RELATION_LIMIT); // sous-détection d'un ami d'ami = visibilité plus stricte, jamais plus large
    for (const row of second) if (row.followingId !== viewerId && !friends.has(row.followingId)) friendsOfFriends.add(row.followingId);
  }
  const me = positions.find((row) => row.id === viewerId);
  const nearby = new Set<string>();
  if (me && me.latitude !== null && me.longitude !== null) {
    for (const row of positions) {
      if (row.id === viewerId || row.latitude === null || row.longitude === null) continue;
      if (haversineKm(me.latitude, me.longitude, row.latitude, row.longitude) <= 50) nearby.add(row.id);
    }
  }
  const settings = new Map(settingsRows.map((row) => [row.userId, row]));
  return { settings, flagsFor: (id) => relationFlagsFor(id, { friends, friendsOfFriends, nearby }) };
}
