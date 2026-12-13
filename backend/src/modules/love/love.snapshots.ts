/**
 * #346 — Dépôt des snapshots du moteur Love. Seul le domaine Love écrit ici : la zone LLM
 * (conversation, parseur) n'importe jamais ce module (voir love.architecture.test.ts).
 *
 * Cycle de vie : `proposed` (critères figés, en attente du clic) → `running` (clic reçu) → `executed` (liste exacte du
 * moteur, vide comprise) ou `failed` (panne, aucune liste). Toute lecture est filtrée par
 * l'utilisateur : le snapshot d'un autre est indiscernable d'un snapshot absent.
 */
import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import type { MATCHING_SNAPSHOT_SOURCES, MatchingSnapshot, MatchingSnapshotItem } from './love.snapshots.schema';

export const SNAPSHOT_PROPOSAL_TTL_MS = 15 * 60 * 1000;
/**
 * Bail d'exécution : un snapshot `running` dont l'échéance est passée a été abandonné (processus
 * arrêté entre la réservation et l'écriture). Il n'est plus « déjà lancé » et la purge l'efface.
 */
export const SNAPSHOT_RUN_LEASE_MS = 2 * 60 * 1000;
/** Fenêtre pendant laquelle une action (#347) peut viser un snapshot exécuté. */
export const SNAPSHOT_ACTION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const snapshotNotFound = () => AppError.notFound('Sélection introuvable', 'SNAPSHOT_NOT_FOUND');

export type SnapshotItemInput = {
  candidateId: string;
  scoreRaw?: number | null;
  scoreDisplay?: number | null;
  confidence?: number | null;
  reasons: unknown;
  breakdown?: unknown;
  unavailable?: unknown;
};

const num = (v: number | null | undefined) => (v !== undefined && v !== null && Number.isFinite(v) ? String(v) : null);

export async function createProposedSnapshot(input: {
  userId: string;
  conversationId?: string | null;
  source: (typeof MATCHING_SNAPSHOT_SOURCES)[number];
  criteria: unknown;
  criteriaHash: string;
  now?: Date;
}): Promise<MatchingSnapshot> {
  const now = input.now ?? new Date();
  const [row] = await db.insert(schema.matchingSnapshots).values({
    userId: input.userId,
    conversationId: input.conversationId ?? null,
    source: input.source,
    status: 'proposed',
    criteria: input.criteria,
    criteriaHash: input.criteriaHash,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SNAPSHOT_PROPOSAL_TTL_MS),
  }).returning();
  return row!;
}

export async function getOwnedSnapshot(userId: string, snapshotId: string): Promise<MatchingSnapshot | null> {
  const [row] = await db.select().from(schema.matchingSnapshots)
    .where(and(eq(schema.matchingSnapshots.id, snapshotId), eq(schema.matchingSnapshots.userId, userId))).limit(1);
  return row ?? null;
}

export async function getOwnedSnapshotWithItems(
  userId: string, snapshotId: string,
): Promise<{ snapshot: MatchingSnapshot; items: MatchingSnapshotItem[] } | null> {
  const snapshot = await getOwnedSnapshot(userId, snapshotId);
  if (!snapshot) return null;
  const items = await db.select().from(schema.matchingSnapshotItems)
    .where(eq(schema.matchingSnapshotItems.snapshotId, snapshotId)).orderBy(asc(schema.matchingSnapshotItems.rank));
  return { snapshot, items };
}

/**
 * Réserve un snapshot `proposed` pour exécution : une seule requête gagne (double clic,
 * retry). Renvoie null si le snapshot n'est pas à l'utilisateur, plus `proposed` ou expiré.
 */
export async function claimProposedSnapshot(userId: string, snapshotId: string, now = new Date()): Promise<MatchingSnapshot | null> {
  const [row] = await db.update(schema.matchingSnapshots)
    .set({ status: 'running', expiresAt: new Date(now.getTime() + SNAPSHOT_RUN_LEASE_MS) })
    .where(and(
      eq(schema.matchingSnapshots.id, snapshotId),
      eq(schema.matchingSnapshots.userId, userId),
      eq(schema.matchingSnapshots.status, 'proposed'),
      gt(schema.matchingSnapshots.expiresAt, now),
    )).returning();
  return row ?? null;
}

/**
 * Remet en `proposed` un snapshot réservé dont l'exécution a échoué techniquement (nouvel essai
 * possible), avec l'échéance d'origine de la proposition.
 */
export async function releaseSnapshotClaim(userId: string, snapshotId: string): Promise<void> {
  await db.update(schema.matchingSnapshots)
    .set({ status: 'proposed', expiresAt: sql`${schema.matchingSnapshots.createdAt} + make_interval(secs => ${SNAPSHOT_PROPOSAL_TTL_MS / 1000})` })
    .where(and(eq(schema.matchingSnapshots.id, snapshotId), eq(schema.matchingSnapshots.userId, userId),
      eq(schema.matchingSnapshots.status, 'running')));
}

/** Enregistre exactement la liste du moteur (ordre = rang 1..n), vide comprise, en une transaction. */
export async function completeSnapshot(userId: string, snapshotId: string, input: {
  algorithmVersion: string;
  policyVersion: string;
  engineParams?: unknown;
  items: SnapshotItemInput[];
  now?: Date;
}): Promise<MatchingSnapshot> {
  const now = input.now ?? new Date();
  return db.transaction(async (tx) => {
    const [row] = await tx.update(schema.matchingSnapshots).set({
      status: 'executed', errorCode: null, algorithmVersion: input.algorithmVersion, policyVersion: input.policyVersion,
      engineParams: input.engineParams ?? null, resultCount: input.items.length, executedAt: now,
      expiresAt: new Date(now.getTime() + SNAPSHOT_ACTION_TTL_MS),
    }).where(and(eq(schema.matchingSnapshots.id, snapshotId), eq(schema.matchingSnapshots.userId, userId),
      eq(schema.matchingSnapshots.status, 'running'))).returning();
    if (!row) throw snapshotNotFound();
    if (input.items.length > 0) {
      await tx.insert(schema.matchingSnapshotItems).values(input.items.map((item, index) => ({
        snapshotId, rank: index + 1, candidateId: item.candidateId,
        scoreRaw: num(item.scoreRaw), scoreDisplay: item.scoreDisplay ?? null, confidence: num(item.confidence),
        reasons: item.reasons ?? [], breakdown: item.breakdown ?? null, unavailable: item.unavailable ?? null,
      })));
    }
    return row;
  });
}

/** Panne ou refus définitif : le snapshot reste `failed`, sans aucun item. */
export async function failSnapshot(userId: string, snapshotId: string, errorCode: string): Promise<void> {
  await db.update(schema.matchingSnapshots).set({ status: 'failed', errorCode })
    .where(and(eq(schema.matchingSnapshots.id, snapshotId), eq(schema.matchingSnapshots.userId, userId)));
}

/**
 * Revue #345–350 (n6) — Recherche texte (POST /love/search) : l'utilisateur a lancé la recherche
 * lui-même, la liste du moteur est enregistrée d'emblée en snapshot `executed` (source
 * `text_search`), pour que ses cartes passent par les mêmes actions et le même feedback.
 */
export async function createExecutedSnapshot(input: {
  userId: string;
  criteria: unknown;
  criteriaHash: string;
  algorithmVersion: string;
  policyVersion: string;
  engineParams?: unknown;
  items: SnapshotItemInput[];
  now?: Date;
}): Promise<MatchingSnapshot> {
  const now = input.now ?? new Date();
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(schema.matchingSnapshots).values({
      userId: input.userId, conversationId: null, source: 'text_search', status: 'executed',
      criteria: input.criteria, criteriaHash: input.criteriaHash, engineParams: input.engineParams ?? null,
      algorithmVersion: input.algorithmVersion, policyVersion: input.policyVersion, resultCount: input.items.length,
      createdAt: now, executedAt: now, expiresAt: new Date(now.getTime() + SNAPSHOT_ACTION_TTL_MS),
    }).returning();
    if (input.items.length > 0) {
      await tx.insert(schema.matchingSnapshotItems).values(input.items.map((item, index) => ({
        snapshotId: row!.id, rank: index + 1, candidateId: item.candidateId,
        scoreRaw: num(item.scoreRaw), scoreDisplay: item.scoreDisplay ?? null, confidence: num(item.confidence),
        reasons: item.reasons ?? [], breakdown: item.breakdown ?? null, unavailable: item.unavailable ?? null,
      })));
    }
    return row!;
  });
}
