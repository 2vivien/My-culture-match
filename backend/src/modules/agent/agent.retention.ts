/**
 * #346 — Rétention de la mémoire agent (job quotidien, crons.ts). Passes bornées : une purge en
 * retard ne bloque rien, la suivante rattrape. L'audio n'est jamais stocké, rien à purger ici.
 */
import { sql } from 'drizzle-orm';
import { db } from '../../infrastructure/database';
import { drainBatches } from '../temporal-messages/temporal.drain';

/** Messages (texte et transcriptions) conservés 12 mois. */
export const AGENT_MESSAGE_RETENTION_DAYS = 365;
/** Signaux extraits conservés 12 mois au plus, moins si `expires_at` est plus proche. */
export const AGENT_SIGNAL_RETENTION_DAYS = 365;
/**
 * #349-d — Tours de l'assistant de messagerie conservés 30 jours seulement : un résumé reprend
 * des messages d'autres personnes, qui ne doivent pas survivre longtemps à leur effacement.
 */
export const AGENT_MESSAGING_RETENTION_DAYS = 30;
export const AGENT_PURGE_BATCH = 1000;

const daysAgo = (days: number, now: Date) => new Date(now.getTime() - days * 86_400_000).toISOString();
// postgres-js expose `count` pour les DML (pas `rowCount`).
const affected = (result: unknown) => Number((result as { count?: number }).count ?? 0);
/** Plafond de lots par passe quotidienne : la purge rattrape un retard sans tourner sans fin. */
export const MAX_PURGE_BATCHES = 50;

export type AgentRetentionResult = { signals: number; messages: number; messaging: number; conversations: number };

export async function purgeAgentMemory(now: Date = new Date(), batch = AGENT_PURGE_BATCH): Promise<AgentRetentionResult> {
  // Lots répétés tant qu'ils sont pleins : plus de 1 000 lignes à purger en un jour ne creusent plus de retard.
  const drain = (run: (limit: number) => Promise<unknown>) => drainBatches(async (limit) => affected(await run(limit)), batch, batch * MAX_PURGE_BATCHES);
  const nowIso = now.toISOString();
  const signalCutoff = daysAgo(AGENT_SIGNAL_RETENTION_DAYS, now);
  const messageCutoff = daysAgo(AGENT_MESSAGE_RETENTION_DAYS, now);
  const signals = await drain((limit) => db.execute(sql`DELETE FROM agent_signals WHERE id IN (
    SELECT id FROM agent_signals WHERE created_at < ${signalCutoff} OR expires_at < ${nowIso} LIMIT ${limit})`));
  // Les signaux d'un message purgé partent avec lui (ON DELETE CASCADE).
  const messages = await drain((limit) => db.execute(sql`DELETE FROM agent_messages WHERE id IN (
    SELECT id FROM agent_messages WHERE created_at < ${messageCutoff} LIMIT ${limit})`));
  const messagingCutoff = daysAgo(AGENT_MESSAGING_RETENTION_DAYS, now);
  const messaging = await drain((limit) => db.execute(sql`DELETE FROM agent_messages WHERE id IN (
    SELECT m.id FROM agent_messages m JOIN agent_conversations c ON c.id = m.conversation_id
    WHERE c.surface = 'messaging' AND m.created_at < ${messagingCutoff} LIMIT ${limit})`));
  // Conversation vide et inactive depuis la même durée (30 jours pour la messagerie) : plus rien à conserver.
  const conversations = await drain((limit) => db.execute(sql`DELETE FROM agent_conversations WHERE id IN (
    SELECT c.id FROM agent_conversations c
    WHERE c.updated_at < CASE WHEN c.surface = 'messaging' THEN ${messagingCutoff}::timestamptz ELSE ${messageCutoff}::timestamptz END
      AND NOT EXISTS (SELECT 1 FROM agent_messages m WHERE m.conversation_id = c.id) LIMIT ${limit})`));
  return { signals, messages, messaging, conversations };
}
