/**
 * #346 — Rétention des snapshots de recherche et du feedback (job quotidien, crons.ts).
 * Hors zone LLM. Passes bornées ; la suivante rattrape.
 */
import { sql } from 'drizzle-orm';
import { db } from '../../infrastructure/database';
import { drainBatches } from '../temporal-messages/temporal.drain';

/** Sélections exécutées (ou échouées) relisibles 180 jours. */
export const SNAPSHOT_RETENTION_DAYS = 180;
/**
 * Feedback conservé 24 mois. Seul un événement serveur (accept, pass, demande, match, blocage…)
 * garde son snapshot en vie jusque-là : un simple rendu ou une vue côté client ne prolonge pas
 * une sélection au-delà de 180 jours.
 */
export const FEEDBACK_RETENTION_DAYS = 730;
export const SNAPSHOT_PURGE_BATCH = 1000;

const daysAgo = (days: number, now: Date) => new Date(now.getTime() - days * 86_400_000).toISOString();
const affected = (result: unknown) => Number((result as { count?: number }).count ?? 0);
/** Plafond de lots par passe quotidienne : la purge rattrape un retard sans tourner sans fin. */
export const MAX_PURGE_BATCHES = 50;

export type SnapshotRetentionResult = { feedback: number; proposals: number; snapshots: number };

export async function purgeMatchingSnapshots(now: Date = new Date(), batch = SNAPSHOT_PURGE_BATCH): Promise<SnapshotRetentionResult> {
  // Lots répétés tant qu'ils sont pleins : plus de 1 000 lignes à purger en un jour ne creusent plus de retard.
  const drain = (run: (limit: number) => Promise<unknown>) => drainBatches(async (limit) => affected(await run(limit)), batch, batch * MAX_PURGE_BATCHES);
  const nowIso = now.toISOString();
  const feedback = await drain((limit) => db.execute(sql`DELETE FROM matching_feedback_events WHERE id IN (
    SELECT id FROM matching_feedback_events WHERE recorded_at < ${daysAgo(FEEDBACK_RETENTION_DAYS, now)} LIMIT ${limit})`));
  // Propositions jamais cliquées (15 min) et exécutions abandonnées (bail dépassé) : rien n'a été montré.
  const proposals = await drain((limit) => db.execute(sql`DELETE FROM matching_snapshots WHERE id IN (
    SELECT id FROM matching_snapshots WHERE status IN ('proposed', 'expired', 'running') AND expires_at < ${nowIso} LIMIT ${limit})`));
  // Sélections anciennes, sauf si un feedback serveur encore conservé y fait référence (ses impressions partent avec elles).
  const snapshots = await drain((limit) => db.execute(sql`DELETE FROM matching_snapshots WHERE id IN (
    SELECT s.id FROM matching_snapshots s WHERE s.status IN ('executed', 'failed') AND s.created_at < ${daysAgo(SNAPSHOT_RETENTION_DAYS, now)}
      AND NOT EXISTS (SELECT 1 FROM matching_feedback_events f WHERE f.snapshot_id = s.id AND f.reported_by = 'server') LIMIT ${limit})`));
  return { feedback, proposals, snapshots };
}
