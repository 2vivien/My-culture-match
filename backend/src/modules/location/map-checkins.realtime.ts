import { eq } from 'drizzle-orm';
import { db } from '../../infrastructure/database';
import { emitToUser } from '../../infrastructure/websocket';
import { locationAudience } from './location.schema';
import { blockedBetween, mutualFollowIds } from './location.service';

export const CHECKIN_EVENT = 'location:checkins:update';

/** Même policy que la lecture : mutual, pas de blocage, audience pour close_friends. */
export function filterCheckinRecipients(
  friendIds: Set<string>, blockedIds: Set<string>, audienceMemberIds: Set<string>, visibility: string,
): string[] {
  if (visibility === 'none') return [];
  const ids = [...friendIds].filter((id) => !blockedIds.has(id));
  return visibility === 'close_friends' ? ids.filter((id) => audienceMemberIds.has(id)) : ids;
}

/**
 * Le payload ne contient jamais de coordonnées, seulement un signal de rafraîchissement :
 * le destinataire relit l'API, qui réapplique les gates au moment de la lecture.
 */
export async function checkinRecipientIds(ownerId: string, visibility: string): Promise<string[]> {
  if (visibility === 'none') return [];
  const [friends, blocked] = await Promise.all([mutualFollowIds(ownerId), blockedBetween(ownerId)]);
  const rows = visibility === 'close_friends'
    ? await db.select({ memberId: locationAudience.memberId }).from(locationAudience).where(eq(locationAudience.ownerId, ownerId))
    : [];
  return filterCheckinRecipients(friends, blocked, new Set(rows.map((r) => r.memberId)), visibility);
}

/** À appeler APRÈS le commit : un rollback ne doit pas notifier d'état inexistant. */
export async function emitCheckinUpdate(ownerId: string, visibility: string, action: 'publish' | 'delete'): Promise<void> {
  for (const userId of await checkinRecipientIds(ownerId, visibility)) {
    emitToUser(userId, CHECKIN_EVENT, { userId: ownerId, action });
  }
}
