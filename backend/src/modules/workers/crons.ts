import { Queue, Worker } from 'bullmq';
import { eq, lt, sql } from 'drizzle-orm';
import { env } from '../../config/env';
import { EVENT_RETENTION_DAYS, LOVE_REQUEST_TTL_DAYS } from '../love/love.config';
import { purgeProductEvents } from '../analytics/product-events.service';
import { affectedRows, drainBatches } from '../temporal-messages/temporal.drain';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { logger } from '../../middleware/logger';
import { warmFollowSuggestionsCache } from '../follows/follow-suggestion.cache';
import { revealDueTemporalMessages } from '../temporal-messages/temporal-messages.service';
import { cleanupExpiredMapNotes } from '../location/map-notes.purge';
import { cleanupExpiredMapCheckins } from '../location/map-checkins.purge';
import { cleanupExpiredMapShareLinks } from '../location/map-share-links.purge';
import { purgeAgentMemory } from '../agent/agent.retention';
import { purgeMatchingSnapshots } from '../love/love.snapshots.retention';
import { recordExpiredLoveRequests } from '../love/love.feedback';
import { ABUSE_EVENT_RETENTION_DAYS } from '../safety/abuse.schema';

// ── presence.cleanup (toutes les 5 min) ────────────────────
export const PRESENCE_CLEANUP_QUEUE_NAME = 'presence.cleanup';
const presenceCleanupQueue = new Queue(PRESENCE_CLEANUP_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

/** Supprime les clés de présence orphelines (sans TTL) — filet de sécurité. */
export async function cleanupPresenceKeys(): Promise<number> {
  let cursor = '0';
  let removed = 0;
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', 'presence:*', 'COUNT', 100);
    cursor = next;
    for (const key of keys) {
      const ttl = await redis.ttl(key);
      if (ttl === -1) {
        await redis.del(key);
        removed += 1;
      }
    }
  } while (cursor !== '0');
  return removed;
}

// ── session.cleanup (quotidien) ────────────────────────────
export const SESSION_CLEANUP_QUEUE_NAME = 'session.cleanup';
const sessionCleanupQueue = new Queue(SESSION_CLEANUP_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

/** Purge des sessions expirées en base (backup PG). */
export async function cleanupExpiredSessions(): Promise<number> {
  const rows = await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date())).returning({ id: schema.sessions.id });
  return rows.length;
}

// ── user.suggestions (quotidien 03h00) ─────────────────────
export const USER_SUGGESTIONS_QUEUE_NAME = 'user.suggestions';
const userSuggestionsQueue = new Queue(USER_SUGGESTIONS_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

/** Pré-génère et met en cache (TTL 24 h) les suggestions des profils complets. */
export async function generateDailySuggestions(limit = 100): Promise<number> {
  const users = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.profileCompleted, true))
    .limit(limit);
  let generated = 0;
  for (const user of users) {
    try {
      generated += await warmFollowSuggestionsCache(user.id);
    } catch {
      // profil incomplet ou données instables : on ignore
    }
  }
  return generated;
}

// ── temporal-message.reveal (toutes les minutes) ──────────
export const TEMPORAL_MESSAGE_REVEAL_QUEUE_NAME = 'temporal-message.reveal';
const temporalMessageRevealQueue = new Queue(TEMPORAL_MESSAGE_REVEAL_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

export async function revealTemporalMessages(): Promise<number> {
  return drainBatches((limit) => revealDueTemporalMessages(limit), 100, 1000);
}

// ── love.events.cleanup (quotidien 05h00) ──────────────────
export const LOVE_EVENTS_CLEANUP_QUEUE_NAME = 'love.events.cleanup';
const loveEventsCleanupQueue = new Queue(LOVE_EVENTS_CLEANUP_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

/** Lots de purge rattrapés dans la même passe quotidienne, bornés (#369). */
export const EVENT_PURGE_BATCH = 1000;
export const EVENT_PURGE_MAX_BATCHES = 50;

/** Purge des événements Love au-delà de la rétention : lots pleins rattrapés dans la passe (plafond borné). */
export async function cleanupLoveEvents(): Promise<number> {
  const cutoff = new Date(Date.now() - EVENT_RETENTION_DAYS * 86400_000);
  return drainBatches(
    async (limit) => affectedRows(await db.execute(sql`DELETE FROM love_events WHERE id IN (SELECT id FROM love_events WHERE created_at < ${cutoff} LIMIT ${limit})`)),
    EVENT_PURGE_BATCH,
    EVENT_PURGE_BATCH * EVENT_PURGE_MAX_BATCHES,
  );
}

// ── abuse-events.cleanup (quotidien 05h30, #380) ────────────
export const ABUSE_EVENTS_CLEANUP_QUEUE_NAME = 'abuse-events.cleanup';
const abuseEventsCleanupQueue = new Queue(ABUSE_EVENTS_CLEANUP_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

/** Purge des événements d'abus au-delà de la rétention (#380, rattrapage borné #369). */
export async function cleanupAbuseEvents(): Promise<number> {
  const cutoff = new Date(Date.now() - ABUSE_EVENT_RETENTION_DAYS * 86400_000);
  return drainBatches(
    async (limit) => affectedRows(await db.execute(sql`DELETE FROM abuse_events WHERE id IN (SELECT id FROM abuse_events WHERE created_at < ${cutoff} LIMIT ${limit})`)),
    EVENT_PURGE_BATCH,
    EVENT_PURGE_BATCH * EVENT_PURGE_MAX_BATCHES,
  );
}

// ── product_events.purge (quotidien 06h00) ─────────────────
export const PRODUCT_EVENTS_PURGE_QUEUE_NAME = 'product-events.purge';
const productEventsPurgeQueue = new Queue(PRODUCT_EVENTS_PURGE_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

// ── map_notes.cleanup (horaire, notes éphémères de 24 h) ────
export const MAP_NOTES_CLEANUP_QUEUE_NAME = 'map-notes.cleanup';
const mapNotesCleanupQueue = new Queue(MAP_NOTES_CLEANUP_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

// ── map_checkins.cleanup (horaire, présences éphémères de 24 h) ─
export const MAP_CHECKINS_CLEANUP_QUEUE_NAME = 'map-checkins.cleanup';
const mapCheckinsCleanupQueue = new Queue(MAP_CHECKINS_CLEANUP_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

// ── map_share_links.cleanup (horaire, liens expirés de partage privé) ─
export const MAP_SHARE_LINKS_CLEANUP_QUEUE_NAME = 'map-share-links.cleanup';
const mapShareLinksCleanupQueue = new Queue(MAP_SHARE_LINKS_CLEANUP_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

// ── agent-memory.retention / love-snapshots.retention (quotidien, #346) ─
export const AGENT_MEMORY_RETENTION_QUEUE_NAME = 'agent-memory.retention';
const agentMemoryRetentionQueue = new Queue(AGENT_MEMORY_RETENTION_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});
export const LOVE_SNAPSHOTS_RETENTION_QUEUE_NAME = 'love-snapshots.retention';
const loveSnapshotsRetentionQueue = new Queue(LOVE_SNAPSHOTS_RETENTION_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

// ── love-requests.expired-feedback (quotidien, #350) ─
export const LOVE_REQUESTS_EXPIRED_QUEUE_NAME = 'love-requests.expired-feedback';
const loveRequestsExpiredQueue = new Queue(LOVE_REQUESTS_EXPIRED_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 100 },
});

// ── Scheduler global ───────────────────────────────────────
const SCHEDULERS: Array<{ queue: Queue; cron: string; process: () => Promise<unknown>; name: string }> = [
  { queue: presenceCleanupQueue, cron: '*/5 * * * *', process: cleanupPresenceKeys, name: PRESENCE_CLEANUP_QUEUE_NAME },
  { queue: sessionCleanupQueue, cron: '0 4 * * *', process: cleanupExpiredSessions, name: SESSION_CLEANUP_QUEUE_NAME },
  { queue: userSuggestionsQueue, cron: '0 3 * * *', process: () => generateDailySuggestions(), name: USER_SUGGESTIONS_QUEUE_NAME },
  { queue: temporalMessageRevealQueue, cron: '* * * * *', process: revealTemporalMessages, name: TEMPORAL_MESSAGE_REVEAL_QUEUE_NAME },
  { queue: loveEventsCleanupQueue, cron: '0 5 * * *', process: cleanupLoveEvents, name: LOVE_EVENTS_CLEANUP_QUEUE_NAME },
  { queue: abuseEventsCleanupQueue, cron: '30 5 * * *', process: cleanupAbuseEvents, name: ABUSE_EVENTS_CLEANUP_QUEUE_NAME },
  { queue: productEventsPurgeQueue, cron: '0 6 * * *', process: () => purgeProductEvents(90), name: PRODUCT_EVENTS_PURGE_QUEUE_NAME },
  { queue: mapNotesCleanupQueue, cron: '0 * * * *', process: () => cleanupExpiredMapNotes(), name: MAP_NOTES_CLEANUP_QUEUE_NAME },
  { queue: mapCheckinsCleanupQueue, cron: '0 * * * *', process: () => cleanupExpiredMapCheckins(), name: MAP_CHECKINS_CLEANUP_QUEUE_NAME },
  { queue: mapShareLinksCleanupQueue, cron: '0 * * * *', process: () => cleanupExpiredMapShareLinks(), name: MAP_SHARE_LINKS_CLEANUP_QUEUE_NAME },
  { queue: agentMemoryRetentionQueue, cron: '30 4 * * *', process: () => purgeAgentMemory(), name: AGENT_MEMORY_RETENTION_QUEUE_NAME },
  { queue: loveSnapshotsRetentionQueue, cron: '45 4 * * *', process: () => purgeMatchingSnapshots(), name: LOVE_SNAPSHOTS_RETENTION_QUEUE_NAME },
  { queue: loveRequestsExpiredQueue, cron: '15 5 * * *', process: () => recordExpiredLoveRequests(new Date(), LOVE_REQUEST_TTL_DAYS), name: LOVE_REQUESTS_EXPIRED_QUEUE_NAME },
];

const workers: Worker[] = [];

/** Démarre les workers + planifie les crons (appelé uniquement dans index.ts). */
export function startCronWorkers(): void {
  if (workers.length > 0) return;
  for (const scheduler of SCHEDULERS) {
    const worker = new Worker(
      scheduler.name,
      async () => {
        const result = await scheduler.process();
        logger.info({ queue: scheduler.name, result }, 'cron exécuté');
      },
      { connection: { url: env.REDIS_URL }, concurrency: 1 },
    );
    worker.on('failed', (job, err) => {
      // AggregateError (ex. échec de connexion DB) a un message vide : ses
      // sous-erreurs portent le vrai motif, on les journalise.
      const detail = err instanceof AggregateError ? err.errors.map((e) => (e instanceof Error ? e.message : String(e))).join(' | ') : '';
      logger.error({ jobId: job?.id, err: { name: err.name, message: detail || err.message } }, `cron ${scheduler.name} échoué`);
    });
    workers.push(worker);
    void scheduler.queue.add('cron', {}, { repeat: { pattern: scheduler.cron }, jobId: `cron-${scheduler.name}` });
  }
}

export async function closeCronQueues(): Promise<void> {
  await Promise.allSettled(workers.map((w) => w.close()));
  await Promise.allSettled(SCHEDULERS.map((s) => s.queue.close()));
}
