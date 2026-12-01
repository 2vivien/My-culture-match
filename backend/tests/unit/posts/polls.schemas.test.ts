import { describe, expect, it } from 'vitest';
import { pollVoteSchema } from '../../../src/modules/posts/polls.schemas';
import { computePollResults, isPollClosed, type PollLike } from '../../../src/modules/posts/polls.service';

const poll = (overrides: Partial<PollLike> = {}): PollLike => ({
  id: 'poll-1',
  question: 'Quelle culture ?',
  options: ['Japon', 'Brésil', 'Sénégal'],
  closesAt: null,
  ...overrides,
});

describe('pollVoteSchema', () => {
  it('accepte un index d’option valide', () => {
    expect(pollVoteSchema.safeParse({ optionIndex: 0 }).success).toBe(true);
    expect(pollVoteSchema.safeParse({ optionIndex: 2 }).success).toBe(true);
  });

  it('rejette un index négatif ou non entier', () => {
    expect(pollVoteSchema.safeParse({ optionIndex: -1 }).success).toBe(false);
    expect(pollVoteSchema.safeParse({ optionIndex: 1.5 }).success).toBe(false);
  });

  it('rejette un champ manquant ou supplémentaire', () => {
    expect(pollVoteSchema.safeParse({}).success).toBe(false);
    expect(pollVoteSchema.safeParse({ optionIndex: 0, extra: true }).success).toBe(false);
  });
});

describe('isPollClosed', () => {
  const now = new Date('2026-12-01T12:00:00.000Z');

  it('un sondage sans date de clôture reste ouvert', () => {
    expect(isPollClosed(null, now)).toBe(false);
  });

  it('est clos à partir de closesAt (inclus)', () => {
    expect(isPollClosed(new Date('2026-12-01T11:59:59.000Z'), now)).toBe(true);
    expect(isPollClosed(now, now)).toBe(true);
    expect(isPollClosed(new Date('2026-12-01T12:00:01.000Z'), now)).toBe(false);
  });
});

describe('computePollResults', () => {
  it('agrège les votes et calcule les pourcentages', () => {
    const r = computePollResults(poll(), [2, 1, 1], null);
    expect(r.totalVotes).toBe(4);
    expect(r.options.map((o) => o.votes)).toEqual([2, 1, 1]);
    expect(r.options.map((o) => o.percentage)).toEqual([50, 25, 25]);
    expect(r.myVote).toBeNull();
    expect(r.closed).toBe(false);
  });

  it('retourne 0 % quand aucun vote', () => {
    const r = computePollResults(poll(), [0, 0, 0], null);
    expect(r.totalVotes).toBe(0);
    expect(r.options.every((o) => o.percentage === 0)).toBe(true);
  });

  it('conserve le vote 0 comme un vote réel (et non null)', () => {
    const r = computePollResults(poll(), [1, 0, 0], 0);
    expect(r.myVote).toBe(0);
  });

  it('expose closesAt ISO et l’état clos', () => {
    const closesAt = new Date('2020-01-01T00:00:00.000Z');
    const r = computePollResults(poll({ closesAt }), [0, 0, 0], null, new Date('2026-01-01T00:00:00.000Z'));
    expect(r.closed).toBe(true);
    expect(r.closesAt).toBe(closesAt.toISOString());
  });
});
