/** #350-d — Lecture des données du jeu Love, sans écriture possible. */
import { and, inArray, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import type { DatasetInputs } from './love.dataset';

/**
 * Lecture seule (transaction READ ONLY) des snapshots exécutés ou en échec sur [from, to[,
 * de leurs items et de leurs événements. Aucune colonne de texte libre n'est lue.
 */
export async function loadLoveDatasetInputs(from: Date, to: Date): Promise<DatasetInputs> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET TRANSACTION READ ONLY`);
    const s = schema.matchingSnapshots;
    const snapshots = await tx.select({
      id: s.id, userId: s.userId, status: s.status, algorithmVersion: s.algorithmVersion, policyVersion: s.policyVersion,
      resultCount: s.resultCount, executedAt: s.executedAt,
    }).from(s).where(and(
      inArray(s.status, ['executed', 'failed']),
      sql`coalesce(${s.executedAt}, ${s.createdAt}) >= ${from.toISOString()}::timestamptz`,
      sql`coalesce(${s.executedAt}, ${s.createdAt}) < ${to.toISOString()}::timestamptz`,
    )).orderBy(s.id);
    const ids = snapshots.filter((x) => x.status === 'executed').map((x) => x.id);
    if (ids.length === 0) return { snapshots, items: [], events: [] };

    const i = schema.matchingSnapshotItems;
    const items = await tx.select({ snapshotId: i.snapshotId, candidateId: i.candidateId, rank: i.rank, scoreDisplay: i.scoreDisplay, breakdown: i.breakdown })
      .from(i).where(inArray(i.snapshotId, ids)).orderBy(i.snapshotId, i.rank);
    const e = schema.matchingFeedbackEvents;
    const events = await tx.select({ snapshotId: e.snapshotId, candidateId: e.candidateId, event: e.event, reportedBy: e.reportedBy, rank: e.rank, recordedAt: e.recordedAt, clientTs: e.clientTs })
      .from(e).where(inArray(e.snapshotId, ids)).orderBy(e.snapshotId, e.recordedAt, e.id);
    return { snapshots, items, events };
  });
}
