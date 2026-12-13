/**
 * #346 — Mémoire durable de l'agent conversationnel (PostgreSQL, indépendante du provider LLM,
 * de Redis et du navigateur). Le module agent possède ces tables ; il ne lit ni n'écrit jamais
 * les snapshots ou actions du moteur Love (voir love.snapshots.schema.ts).
 *
 * Faits observés et inférences restent séparés : un signal `inference` ne modifie jamais
 * `users` ni `love_profiles` ; seule une action de l'utilisateur le fait passer `confirmed`.
 */
import { sql } from 'drizzle-orm';
import { index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { generateId } from '../../shared/utils/ids';
import { conversations, users } from '../../infrastructure/database/schema';

export const AGENT_SURFACES = ['onboarding', 'love', 'messaging'] as const;
export const AGENT_CONVERSATION_STATUSES = ['open', 'closed'] as const;
export const AGENT_MESSAGE_ROLES = ['user', 'assistant', 'notice'] as const;
export const AGENT_MESSAGE_CHANNELS = ['text', 'audio_transcript'] as const;
export const AGENT_SIGNAL_PROVENANCES = ['explicit', 'transcript', 'inference'] as const;
export const AGENT_SIGNAL_STATUSES = ['unconfirmed', 'confirmed', 'rejected', 'superseded'] as const;

/** Version du contrat conversationnel (#345 = 1 : proposition signée, recherche sur clic). */
export const AGENT_CONTRACT_VERSION = 1;

export const agentConversations = pgTable('agent_conversations', {
  id: text('id').primaryKey().$defaultFn(generateId),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  surface: text('surface', { enum: AGENT_SURFACES }).notNull(),
  status: text('status', { enum: AGENT_CONVERSATION_STATUSES }).notNull().default('open'),
  contractVersion: integer('contract_version').notNull().default(AGENT_CONTRACT_VERSION),
  title: text('title'),
  /** #349-d : conversation de messagerie à laquelle l'assistant privé est rattaché (surface messaging). */
  linkedConversationId: text('linked_conversation_id').references(() => conversations.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
}, (t) => [
  index('agent_conversations_user_surface_updated_idx').on(t.userId, t.surface, t.updatedAt.desc()),
  // Partiel, comme dans 0055 : seules les conversations rattachées à une messagerie sont indexées.
  index('agent_conversations_user_linked_idx').on(t.userId, t.linkedConversationId).where(sql`${t.linkedConversationId} IS NOT NULL`),
]);

/** Métadonnées audio minimales : l'audio brut n'est jamais stocké par défaut. */
export type AgentAudioMeta = {
  durationMs: number;
  mime: string;
  lang?: string;
  sttStatus: 'ok' | 'partial' | 'failed';
  sttProvider?: string;
};

export const agentMessages = pgTable('agent_messages', {
  id: text('id').primaryKey().$defaultFn(generateId),
  conversationId: text('conversation_id').notNull().references(() => agentConversations.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: text('role', { enum: AGENT_MESSAGE_ROLES }).notNull(),
  content: text('content').notNull(),
  channel: text('channel', { enum: AGENT_MESSAGE_CHANNELS }).notNull().default('text'),
  /** Identifiant fourni par le client : un rejeu réseau ne crée pas de second message. */
  clientMessageId: text('client_message_id'),
  audio: jsonb('audio').$type<AgentAudioMeta>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('agent_messages_conversation_client_uidx').on(t.conversationId, t.clientMessageId),
  index('agent_messages_conversation_created_idx').on(t.conversationId, t.createdAt),
  index('agent_messages_user_created_idx').on(t.userId, t.createdAt.desc()),
]);

/** Identité de l'extracteur : métadonnée de traçabilité, jamais une clé métier. */
export type AgentExtractorMeta = { provider: string; model: string; promptVersion: string; degraded?: boolean };

export const agentSignals = pgTable('agent_signals', {
  id: text('id').primaryKey().$defaultFn(generateId),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  conversationId: text('conversation_id').notNull().references(() => agentConversations.id, { onDelete: 'cascade' }),
  sourceMessageId: text('source_message_id').notNull().references(() => agentMessages.id, { onDelete: 'cascade' }),
  feature: text('feature').notNull(),
  value: jsonb('value').notNull(),
  provenance: text('provenance', { enum: AGENT_SIGNAL_PROVENANCES }).notNull(),
  confidence: numeric('confidence', { precision: 4, scale: 3 }).notNull(),
  status: text('status', { enum: AGENT_SIGNAL_STATUSES }).notNull().default('unconfirmed'),
  schemaVersion: integer('schema_version').notNull(),
  extractor: jsonb('extractor').$type<AgentExtractorMeta>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
}, (t) => [
  index('agent_signals_user_feature_created_idx').on(t.userId, t.feature, t.createdAt.desc()),
  index('agent_signals_conversation_idx').on(t.conversationId),
]);

export type AgentConversation = typeof agentConversations.$inferSelect;
export type AgentMessage = typeof agentMessages.$inferSelect;
export type AgentSignal = typeof agentSignals.$inferSelect;
