import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { requireAuth } from '../auth/require-auth';
import { enforceFollowRateLimit } from './follows.rate';
import { canViewFollowLists } from '../consent/consent.service';
import { AppError } from '../../shared/utils/AppError';
import {
  acceptFollowRequest,
  blockFollowUser,
  declineFollowRequest,
  dismissFollowSuggestion,
  getFollowRequests,
  getFollowState,
  getFollowStates,
  getFollowSuggestions,
  listFollows,
  setAccountPrivacy,
} from '../users/users.service';

const idParamSchema = z.object({ id: z.string().min(1) });
const idsQuerySchema = z.object({ ids: z.string().min(1) });
const privacySchema = z.object({ isPrivate: z.boolean() });

const followsRoutes = new Hono();
followsRoutes.use('*', requireAuth);

followsRoutes.get('/follows/requests', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getFollowRequests(userId), 200);
});

followsRoutes.post('/follows/requests/:id/accept', zValidator('param', idParamSchema), async (c) => {
  const { userId } = c.get('auth');
  await enforceFollowRateLimit(userId);
  return c.json(await acceptFollowRequest(userId, c.req.valid('param').id), 200);
});

followsRoutes.delete('/follows/requests/:id', zValidator('param', idParamSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await declineFollowRequest(userId, c.req.valid('param').id), 200);
});

followsRoutes.get('/follows/status/:id', zValidator('param', idParamSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getFollowState(userId, c.req.valid('param').id), 200);
});

// Statuts en lot borné (50 ids max, validé par le service) pour la carte des présences.
followsRoutes.get('/follows/statuses', zValidator('query', idsQuerySchema), async (c) => {
  const { userId } = c.get('auth');
  const ids = c.req.valid('query').ids.split(',').map((id) => id.trim()).filter(Boolean);
  return c.json(await getFollowStates(userId, ids), 200);
});

followsRoutes.get('/follows/suggestions', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getFollowSuggestions(userId), 200);
});

followsRoutes.post('/follows/suggestions/:id/dismiss', zValidator('param', idParamSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await dismissFollowSuggestion(userId, c.req.valid('param').id), 200);
});

followsRoutes.patch('/follows/me/privacy', zValidator('json', privacySchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await setAccountPrivacy(userId, c.req.valid('json').isPrivate), 200);
});

followsRoutes.post('/follows/:id/block', zValidator('param', idParamSchema), async (c) => {
  const { userId } = c.get('auth');
  await enforceFollowRateLimit(userId);
  return c.json(await blockFollowUser(userId, c.req.valid('param').id), 200);
});

async function listVisibleFollows(c: Context, targetId: string, direction: 'followers' | 'following') {
  const { userId } = c.get('auth');
  if (!(await canViewFollowLists(userId, targetId))) {
    throw AppError.forbidden('Cette liste de relations n’est pas accessible', 'FOLLOW_LIST_FORBIDDEN');
  }
  const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? 30) || 30));
  return c.json(await listFollows(targetId, direction, userId, c.req.query('cursor'), limit), 200);
}

followsRoutes.get('/follows/followers/:id', zValidator('param', idParamSchema), async (c) => {
  return listVisibleFollows(c, c.req.valid('param').id, 'followers');
});

followsRoutes.get('/follows/following/:id', zValidator('param', idParamSchema), async (c) => {
  return listVisibleFollows(c, c.req.valid('param').id, 'following');
});

export { followsRoutes };
