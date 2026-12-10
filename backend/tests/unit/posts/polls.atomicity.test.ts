import { describe, expect, it } from 'vitest';
import { updatePollForPost } from '../../../src/modules/posts/polls.service';

type Executor = Parameters<typeof updatePollForPost>[2];

/**
 * Executor factice : enregistre les verrous demandés sans toucher à Postgres.
 * Il prouve que l'édition passe bien par un verrou de ligne `FOR UPDATE`.
 */
function fakeExecutor(): { executor: Executor; locks: string[] } {
  const locks: string[] = [];
  const row = { id: 'poll-1', question: 'Question', options: ['A', 'B'], closesAt: null };
  const chain = {
    select: () => chain,
    from: () => chain,
    where: () => chain,
    limit: () => chain,
    for: (mode: string) => {
      locks.push(mode);
      return chain;
    },
    update: () => chain,
    set: () => chain,
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve([row]).then(resolve),
  };
  const executor = {
    transaction: async (callback: (tx: unknown) => Promise<void>) => callback(chain),
  } as unknown as Executor;
  return { executor, locks };
}

describe('P1-2 — édition de sondage sous verrou de ligne', () => {
  it('demande un verrou FOR UPDATE avant de lire le sondage', async () => {
    const { executor, locks } = fakeExecutor();
    await updatePollForPost('post-1', { question: 'Nouvelle question' }, executor);
    expect(locks).toEqual(['update']);
  });
});
