import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { assertCanReadTribePost } from '../tribes/tribes.access';
import { assertCanWriteInTribe } from '../tribes/tribes.sanctions.service';
import type { PollResults } from './polls.schemas';

/** Forme minimale d'un sondage nécessaire au calcul des résultats (testable sans base). */
export interface PollLike {
  id: string;
  question: string;
  options: string[];
  closesAt: Date | null;
}

/** Un sondage est clos dès que `closesAt` est atteint (aucune date = jamais clos). */
export function isPollClosed(closesAt: Date | null | undefined, now: Date = new Date()): boolean {
  return Boolean(closesAt && closesAt.getTime() <= now.getTime());
}

/** Agrège les compteurs par option en résultats prêts à exposer. */
export function computePollResults(
  poll: PollLike,
  counts: number[],
  myVote: number | null | undefined,
  now: Date = new Date(),
): PollResults {
  const totalVotes = counts.reduce((sum, n) => sum + (n > 0 ? n : 0), 0);
  return {
    pollId: poll.id,
    question: poll.question,
    options: poll.options.map((text, index) => {
      const votes = counts[index] ?? 0;
      return {
        index,
        text,
        votes,
        percentage: totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100),
      };
    }),
    totalVotes,
    closed: isPollClosed(poll.closesAt, now),
    closesAt: poll.closesAt ? poll.closesAt.toISOString() : null,
    myVote: myVote === null || myVote === undefined ? null : myVote,
  };
}

/** Persiste le sondage d'une publication `poll` (appelé juste après l'insertion du post). */
export async function createPollForPost(
  postId: string,
  question: string,
  options: string[],
  closesAt?: string | null,
  executor: typeof db = db,
): Promise<void> {
  await executor.insert(schema.postPolls).values({
    postId,
    question: question.trim(),
    options: options.map((o) => o.trim()),
    closesAt: closesAt ? new Date(closesAt) : null,
  });
}

export interface PollUpdate {
  question?: string;
  options?: string[];
  /** `null` = retire la date de clôture (sondage rouvert). */
  closesAt?: string | null;
}

/**
 * Édition d'un sondage par l'auteur. Protège les votes existants :
 * - interdiction d'éditer un sondage clos ;
 * - interdiction de retirer une option dès qu'il y a des votes (les votes sont indexés par position,
 *   réduire le tableau décalerait les indices et corromprait les résultats) ;
 * - la modification du texte d'une option conserve les votes de son index (comportement voulu).
 */
export async function updatePollForPost(postId: string, patch: PollUpdate, executor: typeof db = db): Promise<void> {
  // Verrou de ligne pendant toute la décision : un vote concurrent ne peut plus
  // être inséré entre le comptage des votes et l'écriture des options. Quand
  // l'appelant fournit déjà une transaction, `.transaction()` crée un savepoint.
  return executor.transaction(async (tx) => {
    const dbTx = tx as unknown as typeof db;
    const poll = await loadPoll(postId, dbTx, true);
    if (patch.question === undefined && patch.options === undefined && patch.closesAt === undefined) return;

    if (isPollClosed(poll.closesAt)) {
      throw AppError.badRequest('Ce sondage est terminé', 'POLL_CLOSED');
    }

    const options = patch.options ?? poll.options;
    if (options.length < 2 || options.length > 6) {
      throw AppError.badRequest('Un sondage nécessite entre 2 et 6 options', 'POLL_OPTIONS_REQUIRED');
    }

    if (patch.options && options.length < poll.options.length) {
      const [row] = await dbTx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.postPollVotes)
        .where(eq(schema.postPollVotes.pollId, poll.id));
      if ((row?.count ?? 0) > 0) {
        throw AppError.badRequest(
          'Impossible de retirer une option une fois des votes enregistrés',
          'POLL_OPTION_LOCKED',
        );
      }
    }

    // Les votes sont indexés par position : déplacer une option existante changerait
    // rétroactivement le sens des votes déjà enregistrés.
    if (patch.options) {
      const [voteCount] = await dbTx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.postPollVotes)
        .where(eq(schema.postPollVotes.pollId, poll.id));
      const hasVotes = (voteCount?.count ?? 0) > 0;
      const reordered = options.some((option, index) => {
        const previousIndex = poll.options.indexOf(option);
        return previousIndex !== -1 && previousIndex !== index;
      });
      if (hasVotes && reordered) {
        throw AppError.badRequest(
          'Impossible de réordonner les options une fois des votes enregistrés',
          'POLL_OPTION_ORDER_LOCKED',
        );
      }
    }

    await dbTx
      .update(schema.postPolls)
      .set({
        question: patch.question !== undefined ? patch.question.trim() : poll.question,
        options: options.map((o) => o.trim()),
        closesAt: patch.closesAt !== undefined ? (patch.closesAt ? new Date(patch.closesAt) : null) : poll.closesAt,
      })
      .where(eq(schema.postPolls.postId, postId));
  });
}

async function loadPoll(
  postId: string,
  executor: typeof db = db,
  forUpdate = false,
): Promise<PollLike & { options: string[] }> {
  const query = executor
    .select({
      id: schema.postPolls.id,
      question: schema.postPolls.question,
      options: schema.postPolls.options,
      closesAt: schema.postPolls.closesAt,
    })
    .from(schema.postPolls)
    .where(eq(schema.postPolls.postId, postId))
    .limit(1);
  const [poll] = forUpdate ? await query.for('update') : await query;
  if (!poll) throw AppError.notFound('Sondage introuvable', 'POLL_NOT_FOUND');
  return { ...poll, options: poll.options ?? [] };
}

/** Lit le post et applique le contrôle de visibilité de tribu (mêmes règles que la lecture). */
async function assertPollPostReadable(postId: string, viewerId: string): Promise<{ tribeId: string | null }> {
  const [post] = await db
    .select({ status: schema.posts.status, authorId: schema.posts.authorId, tribeId: schema.posts.tribeId })
    .from(schema.posts)
    .where(eq(schema.posts.id, postId))
    .limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
  if (post.status === 'flagged' && post.authorId !== viewerId) {
    throw AppError.forbidden('Ce post est en attente de modération', 'POST_FLAGGED');
  }
  await assertCanReadTribePost(post.tribeId, viewerId);
  return { tribeId: post.tribeId };
}

/** GET /api/posts/:id/poll/results */
export async function getPollResults(postId: string, viewerId: string): Promise<PollResults> {
  await assertPollPostReadable(postId, viewerId);
  const poll = await loadPoll(postId);

  const tallies = await db
    .select({ optionIndex: schema.postPollVotes.optionIndex, count: sql<number>`COUNT(*)::int` })
    .from(schema.postPollVotes)
    .where(eq(schema.postPollVotes.pollId, poll.id))
    .groupBy(schema.postPollVotes.optionIndex);

  const counts = new Array<number>(poll.options.length).fill(0);
  for (const t of tallies) {
    if (t.optionIndex >= 0 && t.optionIndex < counts.length) counts[t.optionIndex] = t.count;
  }

  let myVote: number | null = null;
  if (viewerId) {
    const [mine] = await db
      .select({ optionIndex: schema.postPollVotes.optionIndex })
      .from(schema.postPollVotes)
      .where(and(eq(schema.postPollVotes.pollId, poll.id), eq(schema.postPollVotes.userId, viewerId)))
      .limit(1);
    myVote = mine?.optionIndex ?? null;
  }

  return computePollResults(poll, counts, myVote);
}

/**
 * POST /api/posts/:id/poll/vote
 * Un seul vote par utilisateur : revoter remplace l'option (upsert). Sondage clos = refus.
 */
export async function votePoll(userId: string, postId: string, optionIndex: number): Promise<PollResults> {
  const { tribeId } = await assertPollPostReadable(postId, userId);
  // Membre muet/banni : mêmes règles d'écriture que les posts et commentaires.
  if (tribeId) await assertCanWriteInTribe(tribeId, userId);

  await db.transaction(async (tx) => {
    // La clôture et les bornes sont re-contrôlées SOUS le verrou : l'auteur peut
    // modifier `closesAt`/`options` simultanément, le vote ne doit pas se baser
    // sur une lecture périmée. L'unicité du vote reste garantie par l'index
    // (pollId, userId), inchangé.
    const poll = await loadPoll(postId, tx as unknown as typeof db, true);
    if (isPollClosed(poll.closesAt)) throw AppError.badRequest('Ce sondage est terminé', 'POLL_CLOSED');
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
      throw AppError.badRequest('Option de sondage invalide', 'POLL_OPTION_INVALID');
    }

    await tx
      .insert(schema.postPollVotes)
      .values({ pollId: poll.id, userId, optionIndex })
      .onConflictDoUpdate({
        target: [schema.postPollVotes.pollId, schema.postPollVotes.userId],
        set: { optionIndex },
      });
  });

  return getPollResults(postId, userId);
}
