import { and, count, desc, eq, gte, isNull, lt, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { notificationsSentTotal } from '../../infrastructure/monitoring/metrics';
import type { NOTIFICATION_TYPE } from '../../shared/constants/enums';
import { emitToUser } from '../../infrastructure/websocket';
import { joinTribe } from '../tribes/tribes.service';
import { acceptFollowRequest, declineFollowRequest } from '../users/users.service';
import { canViewField, canViewProfile } from '../consent/consent.service';
import { blockedCounterparts } from '../../shared/utils/blocks';

type NotificationType = (typeof NOTIFICATION_TYPE)[keyof typeof NOTIFICATION_TYPE];

export interface CreateNotificationInput {
  userId: string;
  actorId?: string | null;
  type: NotificationType;
  action?: string | null;
  target?: string | null;
  metadata?: Record<string, unknown> | null;
}

const unreadCacheKey = (userId: string) => `notifications:unread:${userId}`;
const UNREAD_CACHE_TTL = 60;
const DEDUP_WINDOW_MS = 60 * 60 * 1000;

const ACTION_LABEL: Record<NotificationType, string> = {
  comment: 'a commenté votre post',
  like: 'a aimé votre post',
  invite: 'vous a envoyé une invitation',
  request: 'vous a envoyé une demande',
  match: 'c’est un match !',
  message: 'vous a envoyé un message',
  system: 'système',
};

const SYSTEM_ACTION_LABEL: Record<string, string> = {
  temporal_pending: 'vous a écrit un message temporel à découvrir plus tard',
  nearby_person: 'est près de toi',
  temporal_revealed: 'un message temporel vient d’être révélé dans votre conversation',
};

export type NotificationTargetType = 'post' | 'tribe' | 'profile' | 'conversation';

export interface NotificationDto {
  id: string;
  type: NotificationType;
  action: string | null;
  /** Identifiant brut historique (conservé pour compatibilité). */
  target: string | null;
  /** Destination sûre à ouvrir, uniquement si le front sait la router. */
  targetType: NotificationTargetType | null;
  targetId: string | null;
  metadata: unknown;
  time: string;
  isUnread: boolean;
  /** Vrai si l'action (accepter/refuser) est encore exécutable. */
  actionable: boolean;
  user: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
    label: string;
    subText?: string;
  };
}

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  if (input.actorId && input.actorId === input.userId) return;

  const temporalNotification = input.type === 'system' && (input.action === 'temporal_pending' || input.action === 'temporal_revealed');
  // Verrou advisory sur la clé métier : deux appels concurrents ne peuvent
  // plus tous deux conclure à l'absence de doublon puis insérer deux lignes.
  const dedupKey = `${input.userId}|${input.actorId ?? ''}|${input.type}|${input.target ?? ''}`;
  const row = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${dedupKey}))`);
    if (!temporalNotification) {
      const recent = await tx
        .select({ id: schema.notifications.id })
        .from(schema.notifications)
        .where(
          and(
            eq(schema.notifications.userId, input.userId),
            input.actorId ? eq(schema.notifications.actorId, input.actorId) : isNull(schema.notifications.actorId),
            eq(schema.notifications.type, input.type),
            input.target ? eq(schema.notifications.target, input.target) : undefined,
            gte(schema.notifications.createdAt, new Date(Date.now() - DEDUP_WINDOW_MS)),
          ),
        )
        .limit(1);
      if (recent[0]) return null;
    }
    const [created] = await tx
      .insert(schema.notifications)
      .values({ userId: input.userId, actorId: input.actorId, type: input.type, action: input.action, target: input.target, metadata: input.metadata })
      .returning();
    return created ?? null;
  });
  if (!row) return;
  notificationsSentTotal.inc();
  await redis.del(unreadCacheKey(input.userId));
  const dto = await toDto(row);
  if (dto) emitToUser(input.userId, 'notification:new', dto);
}

/** Traduit le couple type/action en destination routable (sans exposer d'ID brut). */
function resolveTarget(
  row: schema.Notification,
  actorVisible: boolean,
): { targetType: NotificationTargetType | null; targetId: string | null } {
  const metadata = (row.metadata ?? {}) as Record<string, unknown>;
  const conversationId = typeof metadata.conversationId === 'string' ? metadata.conversationId : null;

  if (row.type === 'like' || row.type === 'comment') {
    return row.target ? { targetType: 'post', targetId: row.target } : { targetType: null, targetId: null };
  }
  if (row.type === 'invite') {
    return row.target ? { targetType: 'tribe', targetId: row.target } : { targetType: null, targetId: null };
  }
  if (row.type === 'request') {
    return actorVisible && row.target
      ? { targetType: 'profile', targetId: row.target }
      : { targetType: null, targetId: null };
  }
  if (row.type === 'match') {
    if (conversationId) return { targetType: 'conversation', targetId: conversationId };
    return actorVisible && row.target
      ? { targetType: 'profile', targetId: row.target }
      : { targetType: null, targetId: null };
  }
  if (row.type === 'system' && (row.action === 'temporal_pending' || row.action === 'temporal_revealed')) {
    const id = conversationId ?? row.target;
    return id ? { targetType: 'conversation', targetId: id } : { targetType: null, targetId: null };
  }
  return { targetType: null, targetId: null };
}

async function toDto(row: schema.Notification): Promise<NotificationDto | null> {
  const viewerId = row.userId;
  const actorId = row.actorId;
  const [actor] = actorId
    ? await db.select({ id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar }).from(schema.users).where(eq(schema.users.id, actorId)).limit(1)
    : [];
  const blocked = actorId ? new Set(await blockedCounterparts(viewerId)) : new Set<string>();
  const visible = Boolean(actor && actorId && !blocked.has(actorId) && await canViewProfile(viewerId, actorId!));
  const canSeePhotos = visible && await canViewField(viewerId, actorId!, 'photos');
  const label = row.type === 'system'
    ? SYSTEM_ACTION_LABEL[row.action ?? ''] ?? row.action ?? ACTION_LABEL.system
    : actor ? ACTION_LABEL[row.type] ?? row.action ?? '' : '';

  // Une notification ancienne ne doit plus proposer d'action si la relation a disparu.
  let actionable = false;
  if (row.type === 'request' && row.action === 'follow_request' && actorId) {
    const [follow] = await db.select({ followerId: schema.follows.followerId }).from(schema.follows)
      .where(and(
        eq(schema.follows.followerId, actorId),
        eq(schema.follows.followingId, viewerId),
        eq(schema.follows.status, 'PENDING'),
      )).limit(1);
    actionable = Boolean(follow);
  }

  const { targetType, targetId } = resolveTarget(row, visible);

  return {
    id: row.id,
    type: row.type,
    action: row.action,
    target: row.target,
    targetType,
    targetId,
    metadata: row.metadata,
    time: row.createdAt.toISOString(),
    isUnread: row.isUnread,
    actionable,
    // Acteur supprimé, bloqué ou non consultable : identité neutre, pas de lien.
    user: {
      id: visible ? actorId! : '',
      name: visible ? actor!.name : 'My Culture Match',
      username: visible ? actor!.username : '',
      avatar: visible && canSeePhotos ? actor!.avatar : null,
      label,
      subText: row.action === 'accept' ? 'a accepté votre demande' : undefined,
    },
  };
}

/** Curseur composite : date + id, pour ne pas sauter les notifications du même instant. */
function parseNotificationCursor(raw?: string): { at: Date; id: string } | null {
  if (!raw) return null;
  const [date, id] = raw.split('|');
  if (!date || !id) return null;
  const at = new Date(date);
  if (Number.isNaN(at.getTime())) return null;
  return { at, id };
}

export async function listNotifications(userId: string, cursor?: string, limit = 20): Promise<{ notifications: NotificationDto[]; nextCursor: string | null }> {
  const parsed = parseNotificationCursor(cursor);
  const rows = await db.select().from(schema.notifications).where(and(
    eq(schema.notifications.userId, userId),
    parsed ? or(
      lt(schema.notifications.createdAt, parsed.at),
      and(eq(schema.notifications.createdAt, parsed.at), lt(schema.notifications.id, parsed.id)),
    ) : undefined,
  )).orderBy(desc(schema.notifications.createdAt), desc(schema.notifications.id)).limit(limit + 1);
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? `${last.createdAt.toISOString()}|${last.id}` : null;
  const notifications: NotificationDto[] = [];
  for (const row of page) { const dto = await toDto(row); if (dto) notifications.push(dto); }
  return { notifications, nextCursor };
}

export async function setNotificationRead(userId: string, id: string, isUnread: boolean): Promise<{ success: true }> {
  const [row] = await db.select({ userId: schema.notifications.userId }).from(schema.notifications).where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, userId))).limit(1);
  if (!row) throw AppError.notFound('Notification introuvable', 'NOTIFICATION_NOT_FOUND');
  await db.update(schema.notifications).set({ isUnread }).where(eq(schema.notifications.id, id));
  await redis.del(unreadCacheKey(userId));
  return { success: true };
}

export async function markAllRead(userId: string): Promise<{ success: true }> {
  await db.update(schema.notifications).set({ isUnread: false }).where(eq(schema.notifications.userId, userId));
  await redis.del(unreadCacheKey(userId));
  return { success: true };
}

export async function getUnreadCount(userId: string): Promise<number> {
  const cached = await redis.get(unreadCacheKey(userId));
  if (cached !== null) return Number(cached);
  const [row] = await db.select({ count: count() }).from(schema.notifications).where(and(eq(schema.notifications.userId, userId), eq(schema.notifications.isUnread, true)));
  const value = row?.count ?? 0;
  await redis.set(unreadCacheKey(userId), String(value), 'EX', UNREAD_CACHE_TTL);
  return value;
}

export async function handleNotificationAction(userId: string, id: string, action: 'accept' | 'decline'): Promise<{ success: true; effect?: string }> {
  const [row] = await db.select().from(schema.notifications).where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, userId))).limit(1);
  if (!row) throw AppError.notFound('Notification introuvable', 'NOTIFICATION_NOT_FOUND');
  let effect: string | undefined;
  // `type: 'request'` recouvre deux métiers distincts : la route est déterminée
  // par l'action, pas par le seul type de notification.
  if (row.type === 'request' && row.actorId && row.action === 'follow_request') {
    if (action === 'accept') { await acceptFollowRequest(userId, row.actorId); effect = 'following'; }
    else { await declineFollowRequest(userId, row.actorId); effect = 'follow_declined'; }
  } else if (row.type === 'invite' && row.target) {
    if (action === 'accept') { await joinTribe(row.target, userId); effect = 'joined'; }
  } else if (row.type === 'match' && row.metadata && typeof row.metadata === 'object') {
    const conversationId = (row.metadata as Record<string, unknown>).conversationId;
    if (conversationId && typeof conversationId === 'string') effect = conversationId;
  }
  await db.update(schema.notifications).set({ isUnread: false, action: action ?? row.action }).where(eq(schema.notifications.id, id));
  await redis.del(unreadCacheKey(userId));
  return { success: true, effect };
}
