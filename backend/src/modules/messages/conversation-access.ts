import { and, eq, inArray, ne, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { blockedCounterparts } from '../../shared/utils/blocks';

/** Vérifie côté serveur l'appartenance d'un utilisateur à une conversation. */
export async function isConversationParticipant(
  conversationId: string,
  userId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ userId: schema.conversationParticipants.userId })
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, userId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

async function isBlockedPair(a: string, b: string): Promise<boolean> {
  const [row] = await db
    .select({ blockerId: schema.blocks.blockerId })
    .from(schema.blocks)
    .where(or(
      and(eq(schema.blocks.blockerId, a), eq(schema.blocks.blockedId, b)),
      and(eq(schema.blocks.blockerId, b), eq(schema.blocks.blockedId, a)),
    ))
    .limit(1);
  return Boolean(row);
}

/**
 * Contrôle d'accès commun à toutes les opérations sur une conversation.
 * Un blocage révoque immédiatement l'accès aux conversations 1:1 déjà
 * établies ; les conversations de groupe restent accessibles à leurs autres
 * participants.
 */
export async function canAccessConversation(conversationId: string, userId: string): Promise<boolean> {
  if (!(await isConversationParticipant(conversationId, userId))) return false;
  const [conversation] = await db
    .select({ isGroup: schema.conversations.isGroup })
    .from(schema.conversations)
    .where(eq(schema.conversations.id, conversationId))
    .limit(1);
  if (!conversation) return false;
  if (conversation.isGroup) return true;

  const others = await db
    .select({ userId: schema.conversationParticipants.userId })
    .from(schema.conversationParticipants)
    .where(and(
      eq(schema.conversationParticipants.conversationId, conversationId),
      ne(schema.conversationParticipants.userId, userId),
    ));
  for (const other of others) {
    if (await isBlockedPair(userId, other.userId)) return false;
  }
  return true;
}

/**
 * Variante groupée de `canAccessConversation` pour une liste de conversations.
 * Trois requêtes au total (conversations, participants, blocages) au lieu de
 * plusieurs requêtes SQL par conversation. Le résultat est strictement
 * équivalent au contrôle unitaire : appartenance, conversation de groupe
 * toujours accessible, conversation 1:1 révoquée dès qu'un blocage existe.
 */
export async function accessibleConversationIds(
  userId: string,
  conversationIds: string[],
): Promise<Set<string>> {
  if (conversationIds.length === 0) return new Set();

  const [conversations, participants, blocked] = await Promise.all([
    db
      .select({ id: schema.conversations.id, isGroup: schema.conversations.isGroup })
      .from(schema.conversations)
      .where(inArray(schema.conversations.id, conversationIds)),
    db
      .select({
        conversationId: schema.conversationParticipants.conversationId,
        userId: schema.conversationParticipants.userId,
      })
      .from(schema.conversationParticipants)
      .where(inArray(schema.conversationParticipants.conversationId, conversationIds)),
    blockedCounterparts(userId),
  ]);

  const groupById = new Map(conversations.map((c) => [c.id, c.isGroup]));
  const memberOf = new Set(
    participants.filter((p) => p.userId === userId).map((p) => p.conversationId),
  );
  const othersByConversation = new Map<string, string[]>();
  for (const p of participants) {
    if (p.userId === userId) continue;
    const list = othersByConversation.get(p.conversationId) ?? [];
    list.push(p.userId);
    othersByConversation.set(p.conversationId, list);
  }

  const accessible = new Set<string>();
  for (const id of conversationIds) {
    if (!memberOf.has(id)) continue;
    const isGroup = groupById.get(id);
    if (isGroup === undefined) continue;
    if (isGroup) {
      accessible.add(id);
      continue;
    }
    const others = othersByConversation.get(id) ?? [];
    if (others.some((otherId) => blocked.has(otherId))) continue;
    accessible.add(id);
  }
  return accessible;
}

/** Filtre les destinataires d'un événement selon leur accès courant à la conversation. */
export async function accessibleRecipientIds(
  conversationId: string,
  candidateIds: Iterable<string>,
): Promise<string[]> {
  const checks = await Promise.all(
    [...candidateIds].map(async (id) => (await canAccessConversation(conversationId, id) ? id : null)),
  );
  return checks.filter((id): id is string => id !== null);
}

export async function assertConversationAccess(conversationId: string, userId: string): Promise<void> {
  if (!(await canAccessConversation(conversationId, userId))) {
    throw AppError.forbidden(
      'Cette conversation n’est plus accessible',
      'CONVERSATION_ACCESS_DENIED',
    );
  }
}
