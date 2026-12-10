import { Hono } from 'hono';
import { requireAuth } from '../../auth/require-auth';
import { getRankedExploreData } from './explore.ranking.service';

const exploreV2Routes = new Hono();
exploreV2Routes.use('*', requireAuth);

/** GET /api/explore — variante ADR-007 ; le contrat reste identique (+ events, + reason si explain=1). */
exploreV2Routes.get('/explore', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getRankedExploreData(userId, c.req.query('explain') === '1'), 200);
});

export { exploreV2Routes };
