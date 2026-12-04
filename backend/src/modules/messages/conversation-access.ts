import { and, eq, ne, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';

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
