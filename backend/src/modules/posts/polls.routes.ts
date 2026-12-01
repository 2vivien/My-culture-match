import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { pollVoteSchema } from './polls.schemas';
import { getPollResults, votePoll } from './polls.service';

/**
 * Routes des sondages, montées sous /api/posts (l'authentification est héritée
 * du module parent via `requireAuth`). Déclarées ici pour garder posts.routes.ts lisible.
 */
export const pollRoutes = new Hono();

// POST /api/posts/:id/poll/vote — un seul vote par utilisateur (remplace l'option).
pollRoutes.post('/:id/poll/vote', zValidator('json', pollVoteSchema), async (c) => {
  const { userId } = c.get('auth');
  const { optionIndex } = c.req.valid('json');
  return c.json(await votePoll(userId, c.req.param('id'), optionIndex), 200);
});

// GET /api/posts/:id/poll/results — résultats agrégés + vote du lecteur.
pollRoutes.get('/:id/poll/results', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getPollResults(c.req.param('id'), userId), 200);
});
