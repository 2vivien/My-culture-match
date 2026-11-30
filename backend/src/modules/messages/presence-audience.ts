import { and, eq, ne, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db, schema } from '../../infrastructure/database';

import { filterPresenceAudience, PRESENCE_AUDIENCE_LIMIT } from './presence-audience.policy';

export { filterPresenceAudience, PRESENCE_AUDIENCE_LIMIT };

/**
 * Destinataires autorisés des événements `presence:online` / `presence:offline` de `userId`.
 * 2 requêtes : interlocuteurs (auto-jointure sur les participants) et blocages dans les deux sens.
 */
export async function getPresenceAudience(userId: string): Promise<string[]> {
  const mine = alias(schema.conversationParticipants, 'mine');
  const other = alias(schema.conversationParticipants, 'other');
  const [partners, blocks] = await Promise.all([
    db
      .selectDistinct({ userId: other.userId })
      .from(mine)
      .innerJoin(other, and(eq(other.conversationId, mine.conversationId), ne(other.userId, userId)))
      .where(eq(mine.userId, userId))
      .limit(PRESENCE_AUDIENCE_LIMIT * 2),
    db
      .select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId })
      .from(schema.blocks)
      .where(or(eq(schema.blocks.blockerId, userId), eq(schema.blocks.blockedId, userId))),
  ]);
  const blocked = new Set(blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId)));
  return filterPresenceAudience(userId, partners.map((p) => p.userId), blocked);
}
