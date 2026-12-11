import { desc, eq } from 'drizzle-orm';
import { db } from '../../infrastructure/database';
import { mapShareLinks } from './location.schema';
import type { SharedLinkSummary } from './map-share-links.policy';

const LIST_LIMIT = 50;

/** Liens du propriétaire, triés du plus récent au plus ancien, bornés à 50. */
export async function listShareLinks(userId: string): Promise<SharedLinkSummary[]> {
  const rows = await db.select({
    id: mapShareLinks.id,
    note: mapShareLinks.note,
    expiresAt: mapShareLinks.expiresAt,
    revokedAt: mapShareLinks.revokedAt,
    createdAt: mapShareLinks.createdAt,
  }).from(mapShareLinks)
    .where(eq(mapShareLinks.ownerId, userId))
    .orderBy(desc(mapShareLinks.createdAt))
    .limit(LIST_LIMIT);
  return rows.map((r) => ({
    id: r.id,
    note: r.note,
    expiresAt: r.expiresAt.toISOString(),
    revokedAt: r.revokedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}
