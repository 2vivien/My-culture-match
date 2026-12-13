/**
 * #346 — Accès aux conversations agent. Chaque lecture et écriture est filtrée par l'utilisateur
 * authentifié : une ressource d'un autre utilisateur est indiscernable d'une ressource absente
 * (les appelants répondent 404, jamais 403).
 */
import { and, asc, desc, eq, gt, gte, inArray, lt, ne } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import type { AgentExtractorMeta, AGENT_SIGNAL_PROVENANCES, AGENT_MESSAGE_CHANNELS, AGENT_MESSAGE_ROLES, AGENT_SURFACES, AgentAudioMeta, AgentConversation, AgentMessage, AgentSignal } from './agent.schema';

type Surface = (typeof AGENT_SURFACES)[number];

export const conversationNotFound = () => AppError.notFound('Conversation introuvable', 'AGENT_CONVERSATION_NOT_FOUND');

export async function createAgentConversation(userId: string, surface: Surface, title?: string, linkedConversationId?: string): Promise<AgentConversation> {
  const [row] = await db.insert(schema.agentConversations).values({ userId, surface, title: title ?? null, linkedConversationId: linkedConversationId ?? null }).returning();
  return row!;
}

export async function getOwnedConversation(userId: string, conversationId: string): Promise<AgentConversation | null> {
  const [row] = await db.select().from(schema.agentConversations)
    .where(and(eq(schema.agentConversations.id, conversationId), eq(schema.agentConversations.userId, userId))).limit(1);
  return row ?? null;
}

export async function listAgentConversations(userId: string, surface: Surface, limit = 30): Promise<AgentConversation[]> {
  return db.select().from(schema.agentConversations)
    .where(and(eq(schema.agentConversations.userId, userId), eq(schema.agentConversations.surface, surface)))
    .orderBy(desc(schema.agentConversations.updatedAt)).limit(Math.min(Math.max(limit, 1), 100));
}

/**
 * Conversation d'une surface qui contient déjà ce `clientMessageId` : un premier message rejoué
 * sans `conversationId` (réponse perdue en route) retrouve sa conversation au lieu d'en créer une.
 */
export async function findConversationByClientMessage(userId: string, surface: Surface, clientMessageId: string, linkedConversationId?: string): Promise<string | null> {
  const [row] = await db.select({ id: schema.agentConversations.id }).from(schema.agentMessages)
    .innerJoin(schema.agentConversations, eq(schema.agentConversations.id, schema.agentMessages.conversationId))
    .where(and(
      eq(schema.agentMessages.userId, userId),
      eq(schema.agentMessages.clientMessageId, clientMessageId),
      eq(schema.agentConversations.userId, userId),
      eq(schema.agentConversations.surface, surface),
      ...(linkedConversationId ? [eq(schema.agentConversations.linkedConversationId, linkedConversationId)] : []),
    )).limit(1);
  return row?.id ?? null;
}

export type AppendMessageInput = {
  role: (typeof AGENT_MESSAGE_ROLES)[number];
  content: string;
  channel?: (typeof AGENT_MESSAGE_CHANNELS)[number];
  clientMessageId?: string;
  audio?: AgentAudioMeta;
};

/**
 * Ajoute un message à une conversation de l'utilisateur. Idempotent par `clientMessageId` :
 * un rejeu (réseau, double envoi, retransmission audio) renvoie le message déjà enregistré.
 */
export async function appendAgentMessage(
  userId: string, conversationId: string, input: AppendMessageInput,
): Promise<{ message: AgentMessage; replayed: boolean }> {
  if (!(await getOwnedConversation(userId, conversationId))) throw conversationNotFound();
  const values = {
    conversationId, userId, role: input.role, content: input.content,
    channel: input.channel ?? 'text', clientMessageId: input.clientMessageId ?? null, audio: input.audio ?? null,
  };
  const inserted = await db.insert(schema.agentMessages).values(values).onConflictDoNothing().returning();
  if (inserted[0]) {
    await db.update(schema.agentConversations).set({ updatedAt: new Date() }).where(eq(schema.agentConversations.id, conversationId));
    return { message: inserted[0], replayed: false };
  }
  const [existing] = await db.select().from(schema.agentMessages).where(and(
    eq(schema.agentMessages.conversationId, conversationId),
    eq(schema.agentMessages.userId, userId),
    eq(schema.agentMessages.clientMessageId, input.clientMessageId ?? ''),
  )).limit(1);
  if (!existing) throw AppError.conflict('Message en conflit', 'AGENT_MESSAGE_CONFLICT');
  return { message: existing, replayed: true };
}

/** Un message de l'utilisateur, ou null : celui d'un autre est indiscernable d'un absent. */
export async function getOwnedMessage(userId: string, messageId: string): Promise<AgentMessage | null> {
  const [row] = await db.select().from(schema.agentMessages)
    .where(and(eq(schema.agentMessages.id, messageId), eq(schema.agentMessages.userId, userId))).limit(1);
  return row ?? null;
}

/** Messages d'une conversation de l'utilisateur, du plus ancien au plus récent ; `before` pagine vers le passé. */
export async function listAgentMessages(
  userId: string, conversationId: string, options: { before?: Date; limit?: number } = {},
): Promise<AgentMessage[]> {
  if (!(await getOwnedConversation(userId, conversationId))) throw conversationNotFound();
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const rows = await db.select().from(schema.agentMessages).where(and(
    eq(schema.agentMessages.conversationId, conversationId),
    eq(schema.agentMessages.userId, userId),
    ...(options.before ? [lt(schema.agentMessages.createdAt, options.before)] : []),
  )).orderBy(desc(schema.agentMessages.createdAt)).limit(limit);
  return rows.reverse();
}

/** Derniers tours de l'utilisateur (texte ou transcription), dans l'ordre : seule entrée envoyée au parseur. */
export async function recentUserTurns(userId: string, conversationId: string, limit = 12): Promise<string[]> {
  const rows = await db.select({ content: schema.agentMessages.content }).from(schema.agentMessages).where(and(
    eq(schema.agentMessages.conversationId, conversationId),
    eq(schema.agentMessages.userId, userId),
    eq(schema.agentMessages.role, 'user'),
  )).orderBy(desc(schema.agentMessages.createdAt), desc(schema.agentMessages.id)).limit(limit);
  return rows.map((r) => r.content).reverse();
}

/**
 * Réponse déjà enregistrée après un message utilisateur : distingue un rejeu d'un tour abouti
 * (à ne pas rejouer) d'un rejeu après échec (le tour peut être retenté).
 */
export async function replyAfter(userId: string, message: AgentMessage): Promise<AgentMessage | null> {
  // Seule une réponse arrivée avant le message suivant de l'utilisateur répond à celui-ci : un
  // message resté sans réponse, suivi d'un autre qui en a reçu une, peut encore être retenté.
  const [next] = await db.select({ createdAt: schema.agentMessages.createdAt }).from(schema.agentMessages).where(and(
    eq(schema.agentMessages.conversationId, message.conversationId),
    eq(schema.agentMessages.userId, userId),
    eq(schema.agentMessages.role, 'user'),
    gt(schema.agentMessages.createdAt, message.createdAt),
  )).orderBy(asc(schema.agentMessages.createdAt)).limit(1);
  const [row] = await db.select().from(schema.agentMessages).where(and(
    eq(schema.agentMessages.conversationId, message.conversationId),
    eq(schema.agentMessages.userId, userId),
    ne(schema.agentMessages.role, 'user'),
    gte(schema.agentMessages.createdAt, message.createdAt),
    ...(next ? [lt(schema.agentMessages.createdAt, next.createdAt)] : []),
  )).orderBy(asc(schema.agentMessages.createdAt)).limit(1);
  return row ?? null;
}

export async function deleteAgentConversation(userId: string, conversationId: string): Promise<{ deleted: true }> {
  const rows = await db.delete(schema.agentConversations)
    .where(and(eq(schema.agentConversations.id, conversationId), eq(schema.agentConversations.userId, userId)))
    .returning({ id: schema.agentConversations.id });
  if (!rows[0]) throw conversationNotFound();
  return { deleted: true };
}

export type SignalInput = {
  feature: string;
  value: unknown;
  provenance: (typeof AGENT_SIGNAL_PROVENANCES)[number];
  confidence: number;
};

/**
 * #348-b — Enregistre les signaux extraits d'un message. Les signaux non confirmés précédents
 * de la même conversation et des mêmes champs passent `superseded` : un seul signal vivant par
 * champ. Un signal n'écrit jamais dans `users` ni `love_profiles`.
 */
export async function recordAgentSignals(
  userId: string, conversationId: string, sourceMessageId: string, signals: SignalInput[], extractor: AgentExtractorMeta, schemaVersion: number,
): Promise<number> {
  if (signals.length === 0) return 0;
  return db.transaction(async (tx) => {
    await tx.update(schema.agentSignals).set({ status: 'superseded' }).where(and(
      eq(schema.agentSignals.userId, userId), eq(schema.agentSignals.conversationId, conversationId),
      eq(schema.agentSignals.status, 'unconfirmed'), inArray(schema.agentSignals.feature, signals.map((s) => s.feature)),
    ));
    const rows = await tx.insert(schema.agentSignals).values(signals.map((s) => ({
      userId, conversationId, sourceMessageId, feature: s.feature, value: s.value as object,
      provenance: s.provenance, confidence: s.confidence.toFixed(3), schemaVersion, extractor,
    }))).returning({ id: schema.agentSignals.id });
    return rows.length;
  });
}

const signalsOfSurface = (userId: string, surface: Surface) => and(
  eq(schema.agentSignals.userId, userId),
  inArray(schema.agentSignals.conversationId, db.select({ id: schema.agentConversations.id }).from(schema.agentConversations)
    .where(and(eq(schema.agentConversations.userId, userId), eq(schema.agentConversations.surface, surface)))),
);

/** #349-b — Propositions en attente d'une surface : le signal non confirmé le plus récent par champ. */
export async function listPendingSignals(userId: string, surface: Surface): Promise<AgentSignal[]> {
  const rows = await db.select().from(schema.agentSignals)
    .where(and(signalsOfSurface(userId, surface), eq(schema.agentSignals.status, 'unconfirmed')))
    .orderBy(desc(schema.agentSignals.createdAt));
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.feature) ? false : (seen.add(r.feature), true)));
}

/** L'utilisateur refuse une proposition : le signal passe `rejected`, rien d'autre ne change. */
export async function rejectAgentSignal(userId: string, signalId: string): Promise<AgentSignal> {
  const [row] = await db.update(schema.agentSignals).set({ status: 'rejected' })
    .where(and(eq(schema.agentSignals.id, signalId), eq(schema.agentSignals.userId, userId), eq(schema.agentSignals.status, 'unconfirmed')))
    .returning();
  if (row) return row;
  const [existing] = await db.select().from(schema.agentSignals)
    .where(and(eq(schema.agentSignals.id, signalId), eq(schema.agentSignals.userId, userId))).limit(1);
  if (!existing) throw AppError.notFound('Proposition introuvable', 'AGENT_SIGNAL_NOT_FOUND');
  if (existing.status === 'rejected') return existing;
  throw AppError.conflict('Cette proposition est déjà traitée', 'AGENT_SIGNAL_SETTLED');
}

const sameValue = (a: unknown, b: unknown) => {
  const norm = (v: unknown) => (Array.isArray(v) ? JSON.stringify([...v].map(String).sort()) : JSON.stringify(v));
  return norm(a) === norm(b);
};

/**
 * Après une écriture faite par l'utilisateur (route d'onboarding), les propositions en attente
 * sont soldées : `confirmed` si la valeur enregistrée est celle proposée, `rejected` sinon.
 * Un champ absent de l'écriture laisse ses propositions en attente.
 */
export async function settleAgentSignals(userId: string, surface: Surface, saved: Record<string, unknown>): Promise<{ confirmed: number; rejected: number }> {
  const pending = await db.select().from(schema.agentSignals)
    .where(and(signalsOfSurface(userId, surface), eq(schema.agentSignals.status, 'unconfirmed')));
  const confirmed: string[] = [];
  const rejected: string[] = [];
  for (const s of pending) {
    if (!(s.feature in saved) || saved[s.feature] === undefined) continue;
    (sameValue(s.value, saved[s.feature]) ? confirmed : rejected).push(s.id);
  }
  if (confirmed.length) await db.update(schema.agentSignals).set({ status: 'confirmed' }).where(inArray(schema.agentSignals.id, confirmed));
  if (rejected.length) await db.update(schema.agentSignals).set({ status: 'rejected' }).where(inArray(schema.agentSignals.id, rejected));
  return { confirmed: confirmed.length, rejected: rejected.length };
}
