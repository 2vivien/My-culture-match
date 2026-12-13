import { createHash } from 'node:crypto';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';

/**
 * Minimisation (#380) : la déduplication et les événements d'abus ne conservent
 * jamais le texte du message. Seule son empreinte SHA-256 (hex, 64 caractères)
 * est stockée — dans la clé Redis de compteur comme dans
 * `abuse_events.content_fingerprint`. Les événements sont limités aux faits de
 * modération (acteur, conversation, type, risque, motifs) et purgés après
 * `ABUSE_EVENT_RETENTION_DAYS` (cron `abuse-events.cleanup`, workers/crons.ts).
 */

const REPEAT_TTL = 10 * 60;
const MAX_DUPLICATES = 4;
const URL_LIMIT = 4;

function abuseKey(userId: string) { return `abuse:message:${userId}`; }
function normalize(text: string) { return text.trim().toLowerCase().replace(/\s+/g, ' '); }
/** Empreinte non réversible du message normalisé (jamais le texte lui-même). */
export function fingerprintMessage(normalized: string): string {
  return createHash('sha256').update(normalized).digest('hex');
}

export async function inspectOutgoingMessage(userId: string, conversationId: string, text: string | null): Promise<void> {
  if (!text) return;
  const normalized = normalize(text);
  const urls = normalized.match(/https?:\/\/\S+/g) ?? [];
  if (urls.length > URL_LIMIT) throw AppError.tooMany('Trop de liens dans ce message', 'MESSAGE_LINK_SPAM');

  const fingerprint = fingerprintMessage(normalized);
  const key = `${abuseKey(userId)}:${fingerprint}`;
  const duplicateCount = await redis.incr(key);
  if (duplicateCount === 1) await redis.expire(key, REPEAT_TTL);
  if (duplicateCount > MAX_DUPLICATES) throw AppError.tooMany('Ce message est envoyé trop souvent', 'MESSAGE_DUPLICATE_SPAM');

  const riskReasons: string[] = [];
  if (/(.)\1{9,}/.test(normalized)) riskReasons.push('repeated_characters');
  if ((normalized.match(/@/g) ?? []).length > 8) riskReasons.push('mention_spam');
  if (normalized.length > 1500 && urls.length >= 2) riskReasons.push('promotional_spam');

  if (riskReasons.length > 0) {
    await db.insert(schema.abuseEvents).values({ actorId: userId, conversationId, eventType: 'message_risk', risk: 'medium', reasons: riskReasons.join(','), contentFingerprint: fingerprint });
  }
}
