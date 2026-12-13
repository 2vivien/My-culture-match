import { and, desc, eq, inArray, lt, ne, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { accessibleConversationIds, accessibleRecipientIds, canAccessConversation, isConversationParticipant } from './conversation-access';
import type { SendMessageInput } from './messages.schemas';
import { emitToUser } from '../../infrastructure/websocket';
import { messagesSentTotal } from '../../infrastructure/monitoring/metrics';
import { refreshAfterMessage } from '../relationship-memory/relationship-memory.service';
import { env } from '../../config/env';
import { getMediaProcessResult, statMediaObject } from '../media/media.queue';
import { assertMediaObjectMatchesAsset, selectMessageMediaKey, type MessageMediaType } from './media-validation';
import { rankConversations } from './ranking';

const MESSAGE_RATE_LIMIT = 60; // messages / min / user
const messageRateKey = (userId: string) => `rl:messages:${userId}`;

const conversationCacheKey = (id: string) => `conversation:${id}`;
const conversationMessagesKey = (id: string) => `conversation:${id}:messages`;
const unreadTotalKey = (userId: string) => `unread:${userId}`;

export interface ConversationSummary {
  id: string;
  name: string;
  avatar: string | null;
  isGroup: boolean;
  online: boolean;
  lastMessage: string | null;
  lastMessageAt: string;
  unreadCount: number;
  participant: { id: string; name: string; username: string; avatar: string | null } | null;
}

export interface ChatMessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  type: string;
  text: string | null;
  mediaUrl: string | null;
  audioDur: number | null;
  file: { name: string; size: number } | null;
  isRead: boolean;
  createdAt: string;
}

async function isParticipant(conversationId: string, userId: string): Promise<void> {
  if (!(await isConversationParticipant(conversationId, userId))) {
    throw AppError.forbidden('Vous n’êtes pas participant de cette conversation', 'NOT_A_PARTICIPANT');
  }
  // Un blocage intervenu après la création révoque l'accès à la conversation 1:1.
  if (!(await canAccessConversation(conversationId, userId))) {
    throw AppError.forbidden('Cette conversation n’est plus accessible', 'CONVERSATION_BLOCKED');
  }
}

async function isBlocked(a: string, b: string): Promise<boolean> {
  const [row] = await db
    .select({ blockerId: schema.blocks.blockerId })
    .from(schema.blocks)
    .where(
      or(
        and(eq(schema.blocks.blockerId, a), eq(schema.blocks.blockedId, b)),
        and(eq(schema.blocks.blockerId, b), eq(schema.blocks.blockedId, a)),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** Création de conversation 1:1 (utilisée par match Love / connexion acceptée). */
/** Exécuteur d'écriture : la base, ou la transaction d'un appelant (#347). */
type ConversationWriter = Pick<typeof db, 'insert'>;

/**
 * Crée une conversation 1-1. Avec `writer` = transaction de l'appelant, aucune écriture Redis
 * n'est faite : l'appelant appelle `cacheConversationParticipants` après le commit (#347).
 */
export async function createConversationForUsers(a: string, b: string, writer?: ConversationWriter): Promise<{ id: string }> {
  if (a === b) throw AppError.badRequest('Impossible de discuter avec soi-même', 'SELF_CONVERSATION');
  const exec = writer ?? db;

  const [conversation] = await exec
    .insert(schema.conversations)
    .values({ isGroup: false, name: null, avatar: null, createdById: a })
    .returning({ id: schema.conversations.id });
  if (!conversation) throw AppError.badRequest('Échec de création de la conversation', 'CONVERSATION_CREATE_FAILED');

  await exec.insert(schema.conversationParticipants).values([
    { conversationId: conversation.id, userId: a, unreadCount: 0 },
    { conversationId: conversation.id, userId: b, unreadCount: 0 },
  ]);

  if (!writer) await cacheConversationParticipants(conversation.id, a, b);
  return { id: conversation.id };
}

/** Cache Redis des participants, à appeler après le commit de la transaction qui a créé la conversation. */
export async function cacheConversationParticipants(conversationId: string, a: string, b: string): Promise<void> {
  await redis.hset(conversationCacheKey(conversationId), { participants: JSON.stringify([a, b]) });
}

/** POST /api/conversations — création manuelle. */
export async function createConversation(userId: string, participantId: string): Promise<ConversationSummary> {
  if (userId === participantId) throw AppError.badRequest('Impossible de discuter avec soi-même', 'SELF_CONVERSATION');
  if (await isBlocked(userId, participantId)) {
    throw AppError.forbidden('Impossible de démarrer une conversation', 'BLOCKED');
  }

  const existingRows = await db
    .select({ conversationId: schema.conversationParticipants.conversationId })
    .from(schema.conversationParticipants)
    .where(eq(schema.conversationParticipants.userId, userId));
  const candidateIds = existingRows.map((r) => r.conversationId);
  if (candidateIds.length > 0) {
    const [dup] = await db
      .select({ conversationId: schema.conversationParticipants.conversationId })
      .from(schema.conversationParticipants)
      .where(
        and(
          eq(schema.conversationParticipants.userId, participantId),
          inArray(schema.conversationParticipants.conversationId, candidateIds),
        ),
      )
      .limit(1);
    if (dup) return getConversationSummary(dup.conversationId, userId);
  }

  const { id } = await createConversationForUsers(userId, participantId);
  return getConversationSummary(id, userId);
}

async function getConversationSummary(conversationId: string, userId: string): Promise<ConversationSummary> {
  await isParticipant(conversationId, userId);
  const [conversation] = await db.select().from(schema.conversations).where(eq(schema.conversations.id, conversationId)).limit(1);
  if (!conversation) throw AppError.notFound('Conversation introuvable', 'CONVERSATION_NOT_FOUND');
  const [me] = await db.select({ unreadCount: schema.conversationParticipants.unreadCount, lastReadAt: schema.conversationParticipants.lastReadAt }).from(schema.conversationParticipants).where(and(eq(schema.conversationParticipants.conversationId, conversationId), eq(schema.conversationParticipants.userId, userId))).limit(1);
  const lastMessage = await db.select().from(schema.messages).where(eq(schema.messages.conversationId, conversationId)).orderBy(desc(schema.messages.createdAt)).limit(1);
  const others = await db.select({ userId: schema.conversationParticipants.userId, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar }).from(schema.conversationParticipants).innerJoin(schema.users, eq(schema.users.id, schema.conversationParticipants.userId)).where(and(eq(schema.conversationParticipants.conversationId, conversationId), ne(schema.conversationParticipants.userId, userId)));
  const other = others[0] ? { id: others[0].userId, name: others[0].name, username: others[0].username, avatar: others[0].avatar } : null;
  const online = other ? await isUserOnline(other.id) : false;
  return { id: conversationId, name: conversation.name ?? other?.name ?? 'Conversation', avatar: conversation.avatar ?? other?.avatar ?? null, isGroup: conversation.isGroup, online, lastMessage: lastMessage[0]?.text ?? null, lastMessageAt: lastMessage[0]?.createdAt.toISOString() ?? conversation.lastMessageAt.toISOString(), unreadCount: me?.unreadCount ?? 0, participant: other };
}

async function isUserOnline(userId: string): Promise<boolean> { const cached = await redis.get(`presence:${userId}`); return cached === 'online'; }

/**
 * Liste des conversations en requêtes groupées : plus de getConversationSummary()
 * en boucle (N+1 SQL + Redis). Le contrat ConversationSummary reste identique.
 */
export async function listConversations(userId: string, previewChars = 100): Promise<ConversationSummary[]> {
  const rows = await db
    .select({
      conversationId: schema.conversationParticipants.conversationId,
      unreadCount: schema.conversationParticipants.unreadCount,
      lastMessageAt: schema.conversations.lastMessageAt,
    })
    .from(schema.conversationParticipants)
    .innerJoin(schema.conversations, eq(schema.conversations.id, schema.conversationParticipants.conversationId))
    .where(eq(schema.conversationParticipants.userId, userId))
    .orderBy(desc(schema.conversations.lastMessageAt));
  if (rows.length === 0) return [];

  // Un blocage révoque l'accès aux conversations 1:1, y compris dans la liste.
  // Contrôle groupé : aucune requête par conversation.
  const allowed = await accessibleConversationIds(userId, rows.map((r) => r.conversationId));
  const accessible = rows.filter((row) => allowed.has(row.conversationId));
  if (accessible.length === 0) return [];

  const ids = accessible.map((r) => r.conversationId);
  const inIds = sql.join(ids.map((id) => sql`${id}`), sql`, `);
  const [conversations, others, lastMessages] = await Promise.all([
    db.select().from(schema.conversations).where(inArray(schema.conversations.id, ids)),
    db
      .select({
        conversationId: schema.conversationParticipants.conversationId,
        userId: schema.users.id,
        name: schema.users.name,
        username: schema.users.username,
        avatar: schema.users.avatar,
      })
      .from(schema.conversationParticipants)
      .innerJoin(schema.users, eq(schema.users.id, schema.conversationParticipants.userId))
      .where(and(
        inArray(schema.conversationParticipants.conversationId, ids),
        ne(schema.conversationParticipants.userId, userId),
      )),
    db.execute<{ conversation_id: string; text: string | null; created_at: Date | string }>(sql`
      SELECT DISTINCT ON (conversation_id) conversation_id, text, created_at
      FROM messages WHERE conversation_id IN (${inIds})
      ORDER BY conversation_id, created_at DESC
    `),
  ]);

  const conversationById = new Map(conversations.map((c) => [c.id, c]));
  const otherByConversation = new Map<string, { id: string; name: string; username: string; avatar: string | null }>();
  for (const other of others) {
    if (!otherByConversation.has(other.conversationId)) {
      otherByConversation.set(other.conversationId, {
        id: other.userId, name: other.name, username: other.username, avatar: other.avatar,
      });
    }
  }
  // La requête brute traverse la frontière SQL : le driver peut renvoyer une
  // chaîne ISO plutôt qu'un Date. Normaliser ici pour que .toISOString() soit sûr.
  const lastByConversation = new Map<string, { text: string | null; createdAt: Date }>();
  for (const message of lastMessages) {
    lastByConversation.set(message.conversation_id, { text: message.text, createdAt: new Date(message.created_at) });
  }

  // Une seule lecture Redis pour toute la liste.
  const otherIds = [...new Set(others.map((o) => o.userId))];
  const presence = otherIds.length > 0
    ? await redis.mget(...otherIds.map((id) => `presence:${id}`))
    : [];
  const onlineIds = new Set(otherIds.filter((_, index) => presence[index] === 'online'));

  const summaries: ConversationSummary[] = accessible.map((row) => {
    const conversation = conversationById.get(row.conversationId);
    const other = otherByConversation.get(row.conversationId) ?? null;
    const last = lastByConversation.get(row.conversationId);
    let lastMessage = last?.text ?? null;
    if (lastMessage && lastMessage.length > previewChars) lastMessage = `${lastMessage.slice(0, previewChars)}…`;
    return {
      id: row.conversationId,
      name: conversation?.name ?? other?.name ?? 'Conversation',
      avatar: conversation?.avatar ?? other?.avatar ?? null,
      isGroup: conversation?.isGroup ?? false,
      online: other ? onlineIds.has(other.id) : false,
      lastMessage,
      lastMessageAt: new Date(last?.createdAt ?? conversation?.lastMessageAt ?? row.lastMessageAt).toISOString(),
      unreadCount: row.unreadCount,
      participant: other,
    };
  });
  return env.FEATURE_MESSAGE_RANKING ? rankConversations(summaries) : summaries.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
}

export async function getMessages(conversationId: string, userId: string, cursor?: string, limit = 30): Promise<{ messages: ChatMessageDto[]; nextCursor: string | null }> {
  await isParticipant(conversationId, userId);
  const query = db.select({ id: schema.messages.id, conversationId: schema.messages.conversationId, senderId: schema.messages.senderId, senderName: schema.users.name, type: schema.messages.type, text: schema.messages.text, mediaUrl: schema.messages.mediaUrl, audioDur: schema.messages.audioDur, file: schema.messages.file, isRead: schema.messages.isRead, createdAt: schema.messages.createdAt }).from(schema.messages).innerJoin(schema.users, eq(schema.users.id, schema.messages.senderId)).where(and(eq(schema.messages.conversationId, conversationId), cursor ? lt(schema.messages.createdAt, new Date(cursor)) : undefined)).orderBy(desc(schema.messages.createdAt)).limit(limit + 1);
  const rows = await query; const hasMore = rows.length > limit; const page = rows.slice(0, limit); const nextCursor = hasMore ? page[page.length - 1]?.createdAt.toISOString() ?? null : null;
  return { messages: page.map((m) => ({ id: m.id, conversationId: m.conversationId, senderId: m.senderId, senderName: m.senderName, type: m.type, text: m.text, mediaUrl: m.mediaUrl, audioDur: m.audioDur, file: (m.file as { name: string; size: number } | null) ?? null, isRead: m.isRead, createdAt: m.createdAt.toISOString() })), nextCursor };
}

/** URL publique construite côté serveur à partir d'une clé validée. */
function publicMediaUrl(objectKey: string): string {
  const base = env.MEDIA_PUBLIC_URL?.trim().replace(/\/+$/, '');
  if (base) return `${base}/${encodeURI(objectKey)}`;
  return `http://${env.MINIO_ENDPOINT}:${env.MINIO_PORT}/${env.MINIO_BUCKET_NAME}/${encodeURI(objectKey)}`;
}

/**
 * Valide l'asset finalisé (propriétaire, statut, MIME réel, taille réelle) et
 * vérifie que l'objet stocké n'a pas été remplacé depuis le traitement, puis
 * renvoie l'URL à persister — ou null pour un message texte.
 */
async function validatedMediaUrl(userId: string, input: SendMessageInput): Promise<string | null> {
  if (input.type === 'text') return null;
  if (!input.uploadId) throw AppError.badRequest('Média requis', 'MESSAGE_MEDIA_REQUIRED');
  const asset = await getMediaProcessResult(input.uploadId);
  if (!asset) throw AppError.badRequest('Traitement du média non terminé', 'MEDIA_NOT_READY');
  const servedKey = selectMessageMediaKey(userId, input.type as MessageMediaType, asset);
  const served = await statMediaObject(servedKey);
  if (!served) {
    throw AppError.badRequest('Le média n’est plus disponible, re-téléversez-le', 'MEDIA_MISSING');
  }
  // L'URL présignée ne permet d'écraser que l'objet original : c'est lui qui
  // doit correspondre à l'asset figé par le worker. Pour les images, la clé
  // servie est une variante générée par le serveur, donc adressable uniquement
  // par lui ; on vérifie malgré tout que l'original n'a pas été remplacé.
  assertMediaObjectMatchesAsset(asset, servedKey === asset.objectKey ? served : await statMediaObject(asset.objectKey));
  return publicMediaUrl(servedKey);
}

export async function sendMessage(conversationId: string, userId: string, input: SendMessageInput): Promise<ChatMessageDto> {
  await isParticipant(conversationId, userId);
  const mediaUrl = await validatedMediaUrl(userId, input);
  const count = await redis.incr(messageRateKey(userId));
  if (count === 1) await redis.expire(messageRateKey(userId), 60);
  if (count > MESSAGE_RATE_LIMIT) throw AppError.tooMany('Limite de messages atteinte (60/min)', 'MESSAGE_RATE_LIMITED');
  const participants = await db.select({ userId: schema.conversationParticipants.userId }).from(schema.conversationParticipants).where(eq(schema.conversationParticipants.conversationId, conversationId));
  const [message] = await db.insert(schema.messages).values({
    conversationId, senderId: userId, type: input.type, text: input.text,
    mediaUrl, audioDur: input.audioDur ?? null, file: null,
  }).returning();
  if (!message) throw AppError.badRequest('Échec d’envoi du message', 'MESSAGE_SEND_FAILED');
  messagesSentTotal.inc();
  const others = participants.filter((p) => p.userId !== userId);
  // On ne notifie/incrémente que les participants qui ont toujours accès.
  const otherIds = others.length > 0
    ? await accessibleRecipientIds(conversationId, others.map((p) => p.userId))
    : [];
  if (otherIds.length > 0) {
    await db.update(schema.conversationParticipants).set({ unreadCount: sql`${schema.conversationParticipants.unreadCount} + 1` }).where(and(eq(schema.conversationParticipants.conversationId, conversationId), inArray(schema.conversationParticipants.userId, otherIds)));
    for (const o of otherIds) { await redis.incr(unreadTotalKey(o)); emitToUser(o, 'message:new', { conversationId, message: serializeMessage(message) }); }
  }
  await db.update(schema.conversations).set({ lastMessageAt: new Date() }).where(eq(schema.conversations.id, conversationId));
  await redis.lpush(conversationMessagesKey(conversationId), JSON.stringify(message));
  await redis.ltrim(conversationMessagesKey(conversationId), 0, 49);
  void refreshAfterMessage(conversationId, userId);
  const [senderNameRow] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return serializeMessage(message, senderNameRow?.name ?? '');
}

function serializeMessage(message: schema.Message, senderName = ''): ChatMessageDto { return { id: message.id, conversationId: message.conversationId, senderId: message.senderId, senderName, type: message.type, text: message.text, mediaUrl: message.mediaUrl, audioDur: message.audioDur, file: (message.file as { name: string; size: number } | null) ?? null, isRead: message.isRead, createdAt: message.createdAt.toISOString() }; }

export async function markConversationRead(conversationId: string, userId: string): Promise<{ success: true }> {
  await isParticipant(conversationId, userId);
  const [me] = await db.select({ unreadCount: schema.conversationParticipants.unreadCount }).from(schema.conversationParticipants).where(and(eq(schema.conversationParticipants.conversationId, conversationId), eq(schema.conversationParticipants.userId, userId))).limit(1);
  await db.update(schema.conversationParticipants).set({ unreadCount: 0, lastReadAt: new Date() }).where(and(eq(schema.conversationParticipants.conversationId, conversationId), eq(schema.conversationParticipants.userId, userId)));
  if ((me?.unreadCount ?? 0) > 0) await redis.decrby(unreadTotalKey(userId), me?.unreadCount ?? 0);
  await db.update(schema.messages).set({ isRead: true }).where(and(eq(schema.messages.conversationId, conversationId), ne(schema.messages.senderId, userId)));
  return { success: true };
}

export async function toggleConversationNotifications(conversationId: string, userId: string): Promise<{ notificationsEnabled: boolean }> {
  await isParticipant(conversationId, userId);
  const [row] = await db.select({ notificationsEnabled: schema.conversationParticipants.notificationsEnabled }).from(schema.conversationParticipants).where(and(eq(schema.conversationParticipants.conversationId, conversationId), eq(schema.conversationParticipants.userId, userId))).limit(1);
  const next = !(row?.notificationsEnabled ?? true);
  await db.update(schema.conversationParticipants).set({ notificationsEnabled: next }).where(and(eq(schema.conversationParticipants.conversationId, conversationId), eq(schema.conversationParticipants.userId, userId)));
  return { notificationsEnabled: next };
}

export async function getUnreadTotal(userId: string): Promise<number> { const cached = await redis.get(unreadTotalKey(userId)); return cached === null ? 0 : Number(cached); }
