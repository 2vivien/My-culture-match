import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { optionalAuth } from '../auth/optional-auth';
import { searchQuerySchema } from './search.schemas';
import { search } from './search.service';

const searchRoutes = new Hono();

searchRoutes.use('*', optionalAuth);

/** GET /api/search?q=&type=&limit=&offset= — recherche multi-entités. */
searchRoutes.get('/search', zValidator('query', searchQuerySchema), async (c) => {
  const { q, type, limit, offset } = c.req.valid('query');
  const auth = c.get('auth') as { userId: string } | undefined;
  const userId = auth?.userId;
  const results = await search(userId, q, type, limit, offset);
  return c.json(results, 200);
});

export { searchRoutes };
