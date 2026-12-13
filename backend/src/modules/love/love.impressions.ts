/**
 * #350-b — Ce que le serveur ne sait pas : la carte a-t-elle été rendue, vue, sa fiche ouverte ?
 *
 * Le client envoie un lot d'événements pour un snapshot qu'il possède. Le rang et la version
 * d'algorithme viennent toujours de l'item du snapshot : un candidat absent du snapshot, ou un
 * rang annoncé qui ne correspond pas, est rejeté et compté (jamais écrit). Une clé d'idempotence
 * par (événement, snapshot, candidat) : renvoyer le même lot n'ajoute aucune ligne.
 */
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { loveFeedbackEventsTotal, loveFeedbackRejectedTotal, rankBucket } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import { rateLimitHit } from '../../shared/utils/rate-limit';
import { getOwnedSnapshot, snapshotNotFound } from './love.snapshots';

export const CLIENT_FEEDBACK_EVENTS = ['ui_rendered', 'seen', 'profile_open'] as const;
export type ClientFeedbackEvent = (typeof CLIENT_FEEDBACK_EVENTS)[number];

/** Lots par minute et par utilisateur (une sélection fait au plus 3 lots : rendu, vues, fiches). */
export const IMPRESSIONS_RATE_LIMIT = 60;
export const IMPRESSIONS_MAX_BATCH = 50;
/** Horodatage client accepté jusqu'à 5 min dans le futur (dérive d'horloge), sinon ignoré. */
const CLIENT_TS_MAX_SKEW_MS = 5 * 60_000;

export const loveImpressionsSchema = z.object({
  events: z.array(z.object({
    candidateId: z.string().min(1).max(64),
    event: z.enum(CLIENT_FEEDBACK_EVENTS),
    /** Rang affiché, tel que le client le croit : contrôlé, jamais écrit. */
    rank: z.number().int().min(1).max(1000).optional(),
    clientTs: z.string().datetime({ offset: true }).optional(),
  }).strict()).min(1).max(IMPRESSIONS_MAX_BATCH),
}).strict();
export type LoveImpressionsInput = z.infer<typeof loveImpressionsSchema>;

export type RejectReason = 'not_in_snapshot' | 'rank_mismatch';
export type LoveImpressionsResult = {
  accepted: number;
  duplicates: number;
  rejected: { candidateId: string; event: ClientFeedbackEvent; reason: RejectReason }[];
};

function clientTimestamp(raw: string | undefined, now: Date): Date | null {
  if (!raw) return null;
  const ts = new Date(raw);
  return Number.isNaN(ts.getTime()) || ts.getTime() > now.getTime() + CLIENT_TS_MAX_SKEW_MS ? null : ts;
}

export async function recordLoveImpressions(
  userId: string, snapshotId: string, input: LoveImpressionsInput, now = new Date(),
): Promise<LoveImpressionsResult> {
  const rate = await rateLimitHit(`love-impressions:${userId}`, IMPRESSIONS_RATE_LIMIT, 60);
  if (!rate.allowed) throw AppError.tooMany('Trop d’événements, réessaie dans un instant', 'RATE_LIMITED');

  const snapshot = await getOwnedSnapshot(userId, snapshotId);
  // Seule une sélection exécutée a pu être affichée.
  if (!snapshot || snapshot.status !== 'executed') throw snapshotNotFound();

  const items = await db.select({ candidateId: schema.matchingSnapshotItems.candidateId, rank: schema.matchingSnapshotItems.rank })
    .from(schema.matchingSnapshotItems).where(eq(schema.matchingSnapshotItems.snapshotId, snapshotId));
  const rankOf = new Map(items.map((i) => [i.candidateId, i.rank]));

  const rejected: LoveImpressionsResult['rejected'] = [];
  const rows = new Map<string, typeof schema.matchingFeedbackEvents.$inferInsert>();
  for (const e of input.events) {
    const rank = rankOf.get(e.candidateId);
    const reason: RejectReason | null = rank === undefined ? 'not_in_snapshot' : e.rank !== undefined && e.rank !== rank ? 'rank_mismatch' : null;
    if (reason) {
      rejected.push({ candidateId: e.candidateId, event: e.event, reason });
      loveFeedbackRejectedTotal.inc({ event: e.event, reason });
      continue;
    }
    const idempotencyKey = `${e.event}:${snapshotId}:${e.candidateId}`;
    if (rows.has(idempotencyKey)) continue;
    rows.set(idempotencyKey, {
      userId, snapshotId, candidateId: e.candidateId, rank, event: e.event, source: 'ui', reportedBy: 'client',
      idempotencyKey, algorithmVersion: snapshot.algorithmVersion, clientTs: clientTimestamp(e.clientTs, now),
    });
  }

  const valid = input.events.length - rejected.length;
  if (rows.size === 0) return { accepted: 0, duplicates: valid, rejected };
  const inserted = await db.insert(schema.matchingFeedbackEvents).values([...rows.values()])
    .onConflictDoNothing().returning({ event: schema.matchingFeedbackEvents.event, rank: schema.matchingFeedbackEvents.rank });
  for (const row of inserted) loveFeedbackEventsTotal.inc({ event: row.event, reported_by: 'client', rank: rankBucket(row.rank ?? 0) });
  return { accepted: inserted.length, duplicates: valid - inserted.length, rejected };
}
