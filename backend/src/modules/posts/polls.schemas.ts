import { z } from 'zod';

/** POST /api/posts/:id/poll/vote — index de l'option choisie (0-based). */
export const pollVoteSchema = z
  .object({
    optionIndex: z.number().int().min(0, 'Index d’option invalide'),
  })
  .strict();

export type PollVoteInput = z.infer<typeof pollVoteSchema>;

/** Résultat d'une option de sondage. */
export interface PollOptionResult {
  index: number;
  text: string;
  votes: number;
  /** Pourcentage arrondi à l'entier (0 quand aucun vote). */
  percentage: number;
}

/** GET /api/posts/:id/poll/results — agrégat du sondage pour le lecteur courant. */
export interface PollResults {
  pollId: string;
  question: string;
  options: PollOptionResult[];
  totalVotes: number;
  closed: boolean;
  closesAt: string | null;
  /** Option choisie par le lecteur (null s'il n'a pas voté). */
  myVote: number | null;
}
