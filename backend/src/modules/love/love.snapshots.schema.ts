/**
 * #346 — Snapshots du moteur Love : la seule source de vérité de ce qui a été proposé.
 * Un snapshot enregistre les paramètres exacts envoyés au moteur, sa version et la liste
 * ordonnée exacte qu'il a renvoyée (scores et raisons tels quels, jamais reformulés par l'IA).
 * Un résultat vide est un snapshot `executed` avec `result_count = 0`.
 */
import { index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { generateId } from '../../shared/utils/ids';
import { users } from '../../infrastructure/database/schema';
import { agentConversations } from '../agent/agent.schema';

export const MATCHING_SNAPSHOT_SOURCES = ['conversation', 'text_search'] as const;
export const MATCHING_SNAPSHOT_STATUSES = ['proposed', 'running', 'executed', 'failed', 'expired'] as const;
export const MATCHING_FEEDBACK_SOURCES = ['ui', 'voice', 'system'] as const;
export const MATCHING_FEEDBACK_REPORTERS = ['client', 'server'] as const;
export const MATCHING_FEEDBACK_EVENTS = [
  'ui_rendered', 'seen', 'profile_open', 'accept', 'pass', 'defer', 'request_sent', 'matched', 'expired', 'block', 'report',
] as const;

export const matchingSnapshots = pgTable('matching_snapshots', {
  id: text('id').primaryKey().$defaultFn(generateId),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  conversationId: text('conversation_id').references(() => agentConversations.id, { onDelete: 'set null' }),
  source: text('source', { enum: MATCHING_SNAPSHOT_SOURCES }).notNull(),
  status: text('status', { enum: MATCHING_SNAPSHOT_STATUSES }).notNull(),
  criteria: jsonb('criteria').notNull(),
  criteriaHash: text('criteria_hash').notNull(),
  engineParams: jsonb('engine_params'),
  algorithmVersion: text('algorithm_version'),
  policyVersion: text('policy_version'),
  resultCount: integer('result_count'),
  errorCode: text('error_code'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  executedAt: timestamp('executed_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (t) => [
  index('matching_snapshots_user_created_idx').on(t.userId, t.createdAt.desc()),
  index('matching_snapshots_conversation_created_idx').on(t.conversationId, t.createdAt),
  index('matching_snapshots_status_expires_idx').on(t.status, t.expiresAt),
]);

export const matchingSnapshotItems = pgTable('matching_snapshot_items', {
  snapshotId: text('snapshot_id').notNull().references(() => matchingSnapshots.id, { onDelete: 'cascade' }),
  rank: integer('rank').notNull(),
  // Effacement RGPD d'un candidat : ses lignes disparaissent de tous les snapshots (voulu).
  candidateId: text('candidate_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  scoreRaw: numeric('score_raw', { precision: 8, scale: 5 }),
  scoreDisplay: integer('score_display'),
  confidence: numeric('confidence', { precision: 6, scale: 5 }),
  reasons: jsonb('reasons').notNull(),
  breakdown: jsonb('breakdown'),
  unavailable: jsonb('unavailable'),
}, (t) => [
  primaryKey({ columns: [t.snapshotId, t.rank] }),
  uniqueIndex('matching_snapshot_items_snapshot_candidate_uidx').on(t.snapshotId, t.candidateId),
  index('matching_snapshot_items_candidate_idx').on(t.candidateId),
]);

export const matchingFeedbackEvents = pgTable('matching_feedback_events', {
  id: text('id').primaryKey().$defaultFn(generateId),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  snapshotId: text('snapshot_id').notNull().references(() => matchingSnapshots.id, { onDelete: 'cascade' }),
  candidateId: text('candidate_id').references(() => users.id, { onDelete: 'cascade' }),
  rank: integer('rank'),
  event: text('event', { enum: MATCHING_FEEDBACK_EVENTS }).notNull(),
  source: text('source', { enum: MATCHING_FEEDBACK_SOURCES }).notNull(),
  reportedBy: text('reported_by', { enum: MATCHING_FEEDBACK_REPORTERS }).notNull(),
  idempotencyKey: text('idempotency_key').notNull(),
  algorithmVersion: text('algorithm_version'),
  clientTs: timestamp('client_ts', { withTimezone: true }),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('matching_feedback_events_user_key_uidx').on(t.userId, t.idempotencyKey),
  index('matching_feedback_events_snapshot_idx').on(t.snapshotId),
  index('matching_feedback_events_event_recorded_idx').on(t.event, t.recordedAt.desc()),
]);

export type MatchingSnapshot = typeof matchingSnapshots.$inferSelect;
export type MatchingSnapshotItem = typeof matchingSnapshotItems.$inferSelect;
export type MatchingFeedbackEvent = typeof matchingFeedbackEvents.$inferSelect;

/**
 * #347 — Registre métier des actions Love prises depuis une sélection. Écrit dans la transaction
 * de l'action : une ligne = une action aboutie, et sa réponse rejouée à l'identique pour la même
 * clé d'idempotence. Distinct des événements analytiques (matching_feedback_events, #350).
 */
export const LOVE_ACTION_KINDS = ['accept', 'pass', 'defer'] as const;

export type LoveActionOutcome = {
  action: (typeof LOVE_ACTION_KINDS)[number];
  snapshotId: string;
  candidateId: string;
  state: 'request_sent' | 'matched' | 'passed' | 'deferred' | 'already_decided';
  matched: boolean;
  conversationId?: string;
};

export const loveActions = pgTable('love_actions', {
  id: text('id').primaryKey().$defaultFn(generateId),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  snapshotId: text('snapshot_id').notNull().references(() => matchingSnapshots.id, { onDelete: 'cascade' }),
  candidateId: text('candidate_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  action: text('action', { enum: LOVE_ACTION_KINDS }).notNull(),
  idempotencyKey: text('idempotency_key').notNull(),
  outcome: jsonb('outcome').$type<LoveActionOutcome>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('love_actions_user_key_uidx').on(t.userId, t.idempotencyKey),
  // Une seule décision (accept ou pass) par personne et par candidat ; defer peut se répéter.
  uniqueIndex('love_actions_user_candidate_decision_uidx').on(t.userId, t.candidateId).where(sql`${t.action} in ('accept', 'pass')`),
  index('love_actions_snapshot_idx').on(t.snapshotId),
]);

export type LoveAction = typeof loveActions.$inferSelect;
