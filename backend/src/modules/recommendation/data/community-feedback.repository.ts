import { and, eq } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import type { FeedbackKind } from '../routes/community-feedback.schemas';

/** Upsert du feedback (un seul état par paire viewer/tribu). */
export async function saveFeedback(userId: string, tribeId: string, kind: FeedbackKind): Promise<void> {
  await db.insert(schema.tribeFeedback).values({ userId, tribeId, kind, updatedAt: new Date() })
    .onConflictDoUpdate({ target: [schema.tribeFeedback.userId, schema.tribeFeedback.tribeId], set: { kind, updatedAt: new Date() } });
}

export async function tribeExists(tribeId: string): Promise<boolean> {
  const [row] = await db.select({ id: schema.tribes.id }).from(schema.tribes).where(eq(schema.tribes.id, tribeId)).limit(1);
  return Boolean(row);
}

export async function removeFeedback(userId: string, tribeId: string): Promise<void> {
  await db.delete(schema.tribeFeedback).where(and(eq(schema.tribeFeedback.userId, userId), eq(schema.tribeFeedback.tribeId, tribeId)));
}
