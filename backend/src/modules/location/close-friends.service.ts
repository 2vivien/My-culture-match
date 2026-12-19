import { and, eq, inArray } from 'drizzle-orm';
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

/** Amis mutuels (hors bloqués et soi-même), cochés d'abord ; la liste elle-même n'est jamais exposée aux autres. */
export async function listCloseFriends(ownerId: string): Promise<CloseFriendEntry[]> {
  const [mutualIds, blockedIds] = await Promise.all([mutualFollowIds(ownerId), blockedBetween(ownerId)]);
  const ids = [...mutualIds].filter((id) => id !== ownerId && !blockedIds.has(id));
  if (ids.length === 0) return [];
  const [rows, mine] = await Promise.all([
    db.select({ id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar }).from(schema.users).where(inArray(schema.users.id, ids)),
    db.select({ memberId: closeFriends.memberId }).from(closeFriends).where(eq(closeFriends.ownerId, ownerId)),
  ]);
  const mineSet = new Set(mine.map((r) => r.memberId));
  return rows
    .map((r) => ({ userId: r.id, name: r.name, username: r.username, avatar: r.avatar, isCloseFriend: mineSet.has(r.id) }))
    .sort((a, b) => Number(b.isCloseFriend) - Number(a.isCloseFriend) || a.name.localeCompare(b.name));
}

export async function addCloseFriend(ownerId: string, memberId: string) {
  if (memberId === ownerId) throw AppError.badRequest('Tu ne peux pas t’ajouter toi-même', 'CLOSE_FRIEND_SELF');
  const [mutualIds, blockedIds] = await Promise.all([mutualFollowIds(ownerId), blockedBetween(ownerId)]);
  if (!mutualIds.has(memberId) || blockedIds.has(memberId)) throw AppError.notFound('Ami mutuel introuvable', 'CLOSE_FRIEND_NOT_MUTUAL');
  await db.insert(closeFriends).values({ ownerId, memberId }).onConflictDoNothing();
  return { memberId, isCloseFriend: true };
}

export async function removeCloseFriend(ownerId: string, memberId: string) {
  await db.delete(closeFriends).where(and(eq(closeFriends.ownerId, ownerId), eq(closeFriends.memberId, memberId)));
  return { memberId, isCloseFriend: false };
}
