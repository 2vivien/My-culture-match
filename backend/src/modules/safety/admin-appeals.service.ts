import { and, desc, eq, gt } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { assertAppealTransition } from './appeal.transitions';
import type { AppealDecision, AppealStatus } from './safety.schemas';

type ListOpts = { status?: AppealStatus; cursor?: string; limit?: number };

/** File admin des appels : filtre status, curseur createdAt, limite bornée par le schema Zod. */
export async function listAdminAppeals(opts: ListOpts) {
  const { status, cursor, limit = 20 } = opts;
  const where = [
    status ? eq(schema.moderationAppeals.status, status) : undefined,
    cursor ? gt(schema.moderationAppeals.createdAt, new Date(cursor)) : undefined,
  ].filter(Boolean) as Array<ReturnType<typeof eq>>;

  const rows = await db
    .select({
      id: schema.moderationAppeals.id,
      userId: schema.moderationAppeals.userId,
      moderationActionId: schema.moderationAppeals.moderationActionId,
      reason: schema.moderationAppeals.reason,
      status: schema.moderationAppeals.status,
      reviewerId: schema.moderationAppeals.reviewerId,
      resolution: schema.moderationAppeals.resolution,
      createdAt: schema.moderationAppeals.createdAt,
      resolvedAt: schema.moderationAppeals.resolvedAt,
    })
    .from(schema.moderationAppeals)
    .where(where.length > 0 ? and(...where) : undefined)
    .orderBy(desc(schema.moderationAppeals.createdAt))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const nextCursor = hasMore && page.length > 0 ? new Date(page[page.length - 1]!.createdAt).toISOString() : null;
  return {
    appeals: page.map((r) => ({
      ...r,
      createdAt: new Date(r.createdAt).toISOString(),
      resolvedAt: r.resolvedAt ? new Date(r.resolvedAt).toISOString() : null,
    })),
    nextCursor,
  };
}

/** Tranche l'appel seul : aucune réécriture de moderation_actions ni du contenu modéré. */
export async function resolveAdminAppeal(appealId: string, adminId: string, decision: AppealDecision, resolution?: string) {
  const [appeal] = await db.select().from(schema.moderationAppeals).where(eq(schema.moderationAppeals.id, appealId)).limit(1);
  if (!appeal) throw AppError.notFound('Appel introuvable', 'APPEAL_NOT_FOUND');
  assertAppealTransition(appeal.status, decision);

  const [updated] = await db
    .update(schema.moderationAppeals)
    .set({ status: decision, reviewerId: adminId, resolution: resolution ?? `${decision} par la modération`, resolvedAt: new Date() })
    .where(eq(schema.moderationAppeals.id, appealId))
    .returning();
  return { id: updated!.id, status: updated!.status, resolution: updated!.resolution };
}
