/**
 * Version batchée de canLikeForLove pour les listes Love legacy (candidats, recherche, requêtes).
 * Même décision que la version séquentielle, en un nombre fixe de requêtes (pas de N+1).
 * Le chemin V2 (consent.love.ts) a ses propres règles et n'utilise pas ce module.
 */
import { and, eq, inArray, isNotNull, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { haversineKm } from '../users/users.service';
import { DEFAULT_VISIBILITIES } from './consent.defaults';
import { relationFlagsFor, visibilityAllows } from './consent.policy';

const FOLLOW_ACCEPTED = 'ACCEPTED';
const DEFAULTS = { ...DEFAULT_VISIBILITIES, loveEnabled: false, loveProposalEnabled: true };

export async function canLikeForLoveBatch(viewerId: string, targetIds: readonly string[]): Promise<Map<string, boolean>> {
  const out = new Map<string, boolean>();
  const ids = [...new Set(targetIds)].filter((id) => id !== viewerId);
  if (ids.length === 0) return out;
  const allIds = [viewerId, ...ids];
  const [blockedRows, bannedRows, settingsRows, outgoing, incoming, positions] = await Promise.all([
    db.select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId }).from(schema.blocks)
      .where(or(
        and(eq(schema.blocks.blockerId, viewerId), inArray(schema.blocks.blockedId, ids)),
        and(eq(schema.blocks.blockedId, viewerId), inArray(schema.blocks.blockerId, ids)),
      )),
    db.select({ id: schema.users.id }).from(schema.users)
      .where(and(inArray(schema.users.id, allIds), isNotNull(schema.users.bannedAt))),
    db.select().from(schema.consentSettings).where(inArray(schema.consentSettings.userId, allIds)),
    // Toutes les relations sortantes/entrantes : les amis hors de la liste peuvent être amis d'ami d'une cible.
    db.select({ id: schema.follows.followingId }).from(schema.follows)
      .where(and(eq(schema.follows.followerId, viewerId), eq(schema.follows.status, FOLLOW_ACCEPTED))),
    db.select({ id: schema.follows.followerId }).from(schema.follows)
      .where(and(eq(schema.follows.followingId, viewerId), eq(schema.follows.status, FOLLOW_ACCEPTED))),
    db.select({ id: schema.users.id, latitude: schema.users.latitude, longitude: schema.users.longitude })
      .from(schema.users).where(inArray(schema.users.id, allIds)),
  ]);

  const blocked = new Set<string>();
  for (const row of blockedRows) blocked.add(row.blockerId === viewerId ? row.blockedId : row.blockerId);
  const banned = new Set(bannedRows.map((row) => row.id));
  const settings = new Map(settingsRows.map((row) => [row.userId, row]));
  // Réglages absents du viewer : getConsentSettings séquentiel créerait les défauts (loveEnabled=false).
  const viewer = settings.get(viewerId) ?? DEFAULTS;
  if (!viewer.loveEnabled || banned.has(viewerId)) {
    for (const id of ids) out.set(id, false);
    return out;
  }

  const following = new Set(outgoing.map((row) => row.id));
  const followers = new Set(incoming.map((row) => row.id));
  const friends = new Set([...following].filter((id) => followers.has(id)));
  const friendsOfFriends = new Set<string>();
  if (friends.size > 0) {
    const second = await db.select({ followingId: schema.follows.followingId }).from(schema.follows)
      .where(and(eq(schema.follows.status, FOLLOW_ACCEPTED), inArray(schema.follows.followerId, [...friends])));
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

  for (const id of ids) {
    const target = settings.get(id);
    // Réglages absents de la cible : défauts persistés loveEnabled=false ⇒ rejet fail-closed.
    out.set(id, !blocked.has(id) && !banned.has(id) && !!target?.loveEnabled && target.loveProposalEnabled
      && visibilityAllows(target.loveLikeVisibility, relationFlagsFor(id, { friends, friendsOfFriends, nearby })));
  }
  return out;
}
