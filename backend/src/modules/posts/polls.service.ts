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
): Promise<void> {
  await db.insert(schema.postPolls).values({
    postId,
    question: question.trim(),
    options: options.map((o) => o.trim()),
    closesAt: closesAt ? new Date(closesAt) : null,
  });
}

async function loadPoll(postId: string): Promise<PollLike & { options: string[] }> {
  const [poll] = await db
    .select({
      id: schema.postPolls.id,
      question: schema.postPolls.question,
      options: schema.postPolls.options,
      closesAt: schema.postPolls.closesAt,
    })
    .from(schema.postPolls)
    .where(eq(schema.postPolls.postId, postId))
    .limit(1);
  if (!poll) throw AppError.notFound('Sondage introuvable', 'POLL_NOT_FOUND');
  return { ...poll, options: poll.options ?? [] };
}

/** Lit le post et applique le contrôle de visibilité de tribu (mêmes règles que la lecture). */
async function assertPollPostReadable(postId: string, viewerId: string): Promise<{ tribeId: string | null }> {
  const [post] = await db
    .select({ status: schema.posts.status, tribeId: schema.posts.tribeId })
    .from(schema.posts)
    .where(eq(schema.posts.id, postId))
    .limit(1);
  if (!post || post.status === 'deleted') throw AppError.notFound('Post introuvable', 'POST_NOT_FOUND');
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

  const poll = await loadPoll(postId);
  if (isPollClosed(poll.closesAt)) throw AppError.badRequest('Ce sondage est terminé', 'POLL_CLOSED');
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
    throw AppError.badRequest('Option de sondage invalide', 'POLL_OPTION_INVALID');
  }

  await db
    .insert(schema.postPollVotes)
    .values({ pollId: poll.id, userId, optionIndex })
    .onConflictDoUpdate({
      target: [schema.postPollVotes.pollId, schema.postPollVotes.userId],
      set: { optionIndex },
    });

  return getPollResults(postId, userId);
}
