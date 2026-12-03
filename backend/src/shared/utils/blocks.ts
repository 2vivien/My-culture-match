import { eq, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';

/**
 * Personnes avec lesquelles un blocage existe dans les DEUX sens.
 * Si B bloque A, A ne doit pas voir B (feed, recherche, profils, suggestions…).
 */
export async function blockedCounterparts(userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId })
    .from(schema.blocks)
    .where(or(eq(schema.blocks.blockerId, userId), eq(schema.blocks.blockedId, userId)));
  const out = new Set<string>();
  for (const r of rows) out.add(r.blockerId === userId ? r.blockedId : r.blockerId);
  return out;
}
