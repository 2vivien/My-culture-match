import { and, eq, inArray, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { LIMITS } from './follow-suggestion.constants';

export interface FilterSets {
  existing: ReadonlySet<string>;
  blocked: ReadonlySet<string>;
  dismissed: ReadonlySet<string>;
}

/** Relations, blocages et dismiss dans 5 requêtes bornées, quelle que soit la taille du pool. */
export async function relationFilterSets(viewerId: string, ids: readonly string[]): Promise<FilterSets> {
  const list = [...ids];
  const [outgoing, incoming, blockRows, dismissedRows] = await Promise.all([
    db.select({ id: schema.follows.followingId }).from(schema.follows)
      .where(and(eq(schema.follows.followerId, viewerId), inArray(schema.follows.followingId, list))).limit(LIMITS.union),
    db.select({ id: schema.follows.followerId }).from(schema.follows)
      .where(and(eq(schema.follows.followingId, viewerId), inArray(schema.follows.followerId, list))).limit(LIMITS.union),
    db.select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId }).from(schema.blocks)
      .where(or(
        and(eq(schema.blocks.blockerId, viewerId), inArray(schema.blocks.blockedId, list)),
        and(eq(schema.blocks.blockedId, viewerId), inArray(schema.blocks.blockerId, list)),
      )).limit(LIMITS.union),
    db.select({ id: schema.dismissedSuggestions.dismissedUserId }).from(schema.dismissedSuggestions)
      .where(and(eq(schema.dismissedSuggestions.userId, viewerId), inArray(schema.dismissedSuggestions.dismissedUserId, list)))
      .limit(LIMITS.union),
  ]);
  const existing = new Set([...outgoing, ...incoming].map((row) => row.id));
  const blocked = new Set<string>();
  for (const row of blockRows) blocked.add(row.blockerId === viewerId ? row.blockedId : row.blockerId);
  return {
    existing, blocked, dismissed: new Set(dismissedRows.map((row) => row.id)),
  };
}
