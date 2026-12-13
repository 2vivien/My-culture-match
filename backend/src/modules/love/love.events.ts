/**
 * @deprecated #350-a — love_events est en lecture seule (historique, purgé à 90 jours). Les retours
 * moteur vivent dans matching_snapshot_items ; le feedback dans matching_feedback_events (love.feedback.ts).
 */
import { db, schema } from '../../infrastructure/database';
import { logger } from '../../middleware/logger';
import { generateId } from '../../shared/utils/ids';
import { POLICY_VERSION } from './love.config';

export type LoveEventType = 'impression' | 'profile_open' | 'like' | 'pass' | 'mutual_match' | 'reply' | 'report' | 'block';

/**
 * Mode d'échec : try/catch + log warn, la requête utilisateur continue même si
 * la table est absente (migration non appliquée) ou si PG est en difficulté.
 */
export async function recordLoveEvent(
  userId: string,
  candidateId: string,
  eventType: LoveEventType,
  rank?: number,
  scoreRaw?: number,
  confidence?: number,
): Promise<void> {
  try {
    await db.insert(schema.loveEvents).values({
      id: generateId(),
      userId,
      candidateId,
      eventType,
      rank: rank ?? null,
      scoreRaw: scoreRaw !== undefined && Number.isFinite(scoreRaw) ? String(scoreRaw) : null,
      confidence: confidence !== undefined && Number.isFinite(confidence) ? String(confidence) : null,
      policyVersion: POLICY_VERSION,
    });
  } catch (error) {
    logger.warn({ err: { message: error instanceof Error ? error.message : String(error) }, eventType }, 'love_events insert ignoré');
  }
}
