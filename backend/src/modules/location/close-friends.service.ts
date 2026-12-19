import { and, eq, inArray, ne, notInArray, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { closeFriends } from './location.schema';
import { blockedBetween, mutualFollowIds } from './location.service';

export interface CloseFriendEntry {
  userId: string;
  name: string;
  username: string;
  avatar: string | null;
  isCloseFriend: boolean;
}

/** Personnes de MyCultureMatch (amis mutuels et personnes suivies, hors bloqués et soi-même), cochés d’abord ; la liste elle-même n’est jamais exposée aux autres. */
export async function listCloseFriends(ownerId: string, query?: string): Promise<CloseFriendEntry[]> {
  const q = query?.trim();
  if (q) {
    const [blockedIds, mine] = await Promise.all([
      blockedBetween(ownerId),
      db.select({ memberId: closeFriends.memberId }).from(closeFriends).where(eq(closeFriends.ownerId, ownerId)),
    ]);
    const pattern = `%${q.toLowerCase()}%`;
    const blockedList = [...blockedIds];
    const rows = await db.select({ id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar }).from(schema.users).where(and(
      or(sql`lower(${schema.users.name}) like ${pattern}`, sql`lower(${schema.users.username}) like ${pattern}`),
      ne(schema.users.id, ownerId),
      ...(blockedList.length > 0 ? [notInArray(schema.users.id, blockedList)] : []),
    )).limit(30);
    const mineSet = new Set(mine.map((r) => r.memberId));
    return rows
      .map((r) => ({ userId: r.id, name: r.name, username: r.username, avatar: r.avatar, isCloseFriend: mineSet.has(r.id) }))
      .sort((a, b) => Number(b.isCloseFriend) - Number(a.isCloseFriend) || a.name.localeCompare(b.name));
  }
  const [mutualIds, blockedIds, followingRows, mine] = await Promise.all([
    mutualFollowIds(ownerId),
    blockedBetween(ownerId),
    db.select({ id: schema.follows.followingId }).from(schema.follows).where(and(eq(schema.follows.followerId, ownerId), eq(schema.follows.status, 'ACCEPTED'))),
    db.select({ memberId: closeFriends.memberId }).from(closeFriends).where(eq(closeFriends.ownerId, ownerId)),
  ]);
  const ids = [...new Set([...mutualIds, ...followingRows.map((r) => r.id), ...mine.map((r) => r.memberId)])].filter((id) => id !== ownerId && !blockedIds.has(id));
  if (ids.length === 0) return [];
  const rows = await db.select({ id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar }).from(schema.users).where(inArray(schema.users.id, ids));
  const mineSet = new Set(mine.map((r) => r.memberId));
  return rows
    .map((r) => ({ userId: r.id, name: r.name, username: r.username, avatar: r.avatar, isCloseFriend: mineSet.has(r.id) }))
    .sort((a, b) => Number(b.isCloseFriend) - Number(a.isCloseFriend) || a.name.localeCompare(b.name));
}

export async function addCloseFriend(ownerId: string, memberId: string) {
  if (memberId === ownerId) throw AppError.badRequest('Tu ne peux pas t’ajouter toi-même', 'CLOSE_FRIEND_SELF');
  const [blockedIds, [member]] = await Promise.all([blockedBetween(ownerId), db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, memberId)).limit(1)]);
  if (!member || blockedIds.has(memberId)) throw AppError.notFound('Personne introuvable', 'CLOSE_FRIEND_NOT_FOUND');
  await db.insert(closeFriends).values({ ownerId, memberId }).onConflictDoNothing();
  return { memberId, isCloseFriend: true };
}

export async function removeCloseFriend(ownerId: string, memberId: string) {
  await db.delete(closeFriends).where(and(eq(closeFriends.ownerId, ownerId), eq(closeFriends.memberId, memberId)));
  return { memberId, isCloseFriend: false };
}
