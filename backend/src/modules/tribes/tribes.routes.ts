import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { moderatorRequestSchema } from './tribes.schemas';
import { requireAuth } from '../auth/require-auth';
import {
  createTribeSchema,
  patchTribeSchema,
  listTribesQuerySchema,
  sanctionSchema,
  tribePostsQuerySchema,
  voteSchema,
  promoteModeratorSchema,
  reportSchema,
  createRuleSchema,
  patchRuleSchema,
  createFlairSchema,
  setPostFlairSchema,
} from './tribes.schemas';
import { sanctionMember, liftSanction, listSanctions, listTribeMembers } from './tribes.sanctions.service';
import {
  requestModerator,
  listModeratorRequests,
  listTribes,
  listMyTribes,
  createTribe,
  getTribeDetail,
  patchTribe,
  deleteTribe,
  joinTribe,
  leaveTribe,
  cancelJoinRequest,
  listJoinRequests,
  resolveJoinRequest,
  tribePosts,
  listFlairs,
  createFlair,
  deleteFlair,
  setPostFlair,
  votePost,
  pinTribePost,
  promoteModerator,
  resolveModeratorRequest,
  getTribeNotifications,
  setTribeNotifications,
  inviteToTribe,
  demoteModerator,
  addTribeRule,
  updateTribeRule,
  deleteTribeRule,
  reportTribe,
  reportTribePost,
  listTribeReports,
  resolveTribeReport,
} from './tribes.service';
import { createPost } from '../posts/posts.service';
import { createPostSchema } from '../posts/posts.schemas';
import { redis } from '../../infrastructure/redis';
import { tribeVisitorsKey } from './tribes.service';
import { tribeVisitorsDirtyKey } from '../feed/counters';

/** Routes /api/tribes + /api/tribu (votes). */
export const tribesModule = new Hono();
export const tribuModule = new Hono();

tribesModule.use('*', requireAuth);

// GET /api/tribes
tribesModule.get('/', zValidator('query', listTribesQuerySchema), async (c) => {
  const { search, cursor, limit } = c.req.valid('query');
  const { userId } = c.get('auth');
  const result = await listTribes(search, cursor, limit, userId);
  return c.json(result, 200);
});

// GET /api/tribes/mine — tribus de l'utilisateur courant (sidebar "Your Own Tribes")
// Déclaré avant '/:id' pour que 'mine' ne soit pas intercepté comme id.
tribesModule.get('/mine', async (c) => {
  const { userId } = c.get('auth');
  const tribes = await listMyTribes(userId);
  return c.json({ tribes }, 200);
});

// POST /api/tribes
tribesModule.post('/', zValidator('json', createTribeSchema), async (c) => {
  const { userId } = c.get('auth');
  const input = c.req.valid('json');
  const tribe = await createTribe(userId, input);
  return c.json(tribe, 201);
});

// GET /api/tribes/:id — détail (incrémente visitors APRÈS validation : tribu inconnue = aucune visite en attente)
tribesModule.get('/:id', async (c) => {
  const { userId } = c.get('auth');
  const tribeId = c.req.param('id');
  const tribe = await getTribeDetail(tribeId, userId);
  await redis.incr(tribeVisitorsKey(tribeId));
  await redis.zadd(tribeVisitorsDirtyKey, Date.now(), tribeId);
  tribe.visitorsCount += 1; // la visite courante, pas encore flushée en base
  return c.json(tribe, 200);
});

// PATCH /api/tribes/:id
tribesModule.patch('/:id', zValidator('json', patchTribeSchema), async (c) => {
  const { userId } = c.get('auth');
  const patch = c.req.valid('json');
  const tribe = await patchTribe(c.req.param('id'), userId, patch);
  return c.json(tribe, 200);
});

// DELETE /api/tribes/:id
tribesModule.delete('/:id', async (c) => {
  const { userId } = c.get('auth');
  await deleteTribe(c.req.param('id'), userId);
  return c.json({ success: true }, 200);
});

// POST /api/tribes/:id/join
tribesModule.post('/:id/join', async (c) => {
  const { userId } = c.get('auth');
  const result = await joinTribe(c.req.param('id'), userId);
  return c.json(result, 200);
});

// DELETE /api/tribes/:id/join-request — retirer sa demande d'adhésion (tribu privée)
tribesModule.delete('/:id/join-request', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await cancelJoinRequest(c.req.param('id'), userId), 200);
});

// GET /api/tribes/:id/join-requests — demandes en attente (modérateur+)
tribesModule.get('/:id/join-requests', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await listJoinRequests(c.req.param('id'), userId), 200);
});

// POST /api/tribes/:id/join-requests/:userId/approve | decline (modérateur+)
tribesModule.post('/:id/join-requests/:userId/approve', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await resolveJoinRequest(c.req.param('id'), userId, c.req.param('userId'), true), 200);
});
tribesModule.post('/:id/join-requests/:userId/decline', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await resolveJoinRequest(c.req.param('id'), userId, c.req.param('userId'), false), 200);
});

// DELETE /api/tribes/:id/leave
tribesModule.delete('/:id/leave', async (c) => {
  const { userId } = c.get('auth');
  const result = await leaveTribe(c.req.param('id'), userId);
  return c.json(result, 200);
});

// GET /api/tribes/:id/posts
tribesModule.get('/:id/posts', zValidator('query', tribePostsQuerySchema), async (c) => {
  const { userId } = c.get('auth');
  const { cursor, limit, sort, t, flairId } = c.req.valid('query');
  const result = await tribePosts(c.req.param('id'), userId, cursor, limit, sort, t, flairId);
  return c.json(result, 200);
});

// GET /api/tribes/:id/flairs
tribesModule.get('/:id/flairs', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await listFlairs(c.req.param('id'), userId), 200);
});

// POST /api/tribes/:id/flairs — modérateur+
tribesModule.post('/:id/flairs', zValidator('json', createFlairSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await createFlair(c.req.param('id'), userId, c.req.valid('json')), 201);
});

// DELETE /api/tribes/:id/flairs/:flairId — modérateur+
tribesModule.delete('/:id/flairs/:flairId', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await deleteFlair(c.req.param('id'), userId, c.req.param('flairId')), 200);
});

// PUT /api/tribes/:id/posts/:postId/flair — auteur ou modérateur
tribesModule.put('/:id/posts/:postId/flair', zValidator('json', setPostFlairSchema), async (c) => {
  const { userId } = c.get('auth');
  const { flairId } = c.req.valid('json');
  return c.json(await setPostFlair(c.req.param('id'), c.req.param('postId'), userId, flairId), 200);
});

// GET /api/tribes/:id/rules
tribesModule.get('/:id/rules', async (c) => {
  const { userId } = c.get('auth');
  const tribe = await getTribeDetail(c.req.param('id'), userId);
  return c.json({ rules: tribe.rules }, 200);
});

// GET /api/tribes/:id/moderators
tribesModule.get('/:id/moderators', async (c) => {
  const { userId } = c.get('auth');
  const tribe = await getTribeDetail(c.req.param('id'), userId);
  return c.json({ moderators: tribe.moderators }, 200);
});

// POST /api/tribes/:id/posts — poster dans la tribu
tribesModule.post('/:id/posts', zValidator('json', createPostSchema), async (c) => {
  const { userId } = c.get('auth');
  const tribeId = c.req.param('id');
  const input = c.req.valid('json');
  const post = await createPost(userId, { ...input, tribeId });
  return c.json(post, 201);
});

// POST /api/tribes/:id/posts/:postId/pin — pin/unpin (moderator+)
tribesModule.post('/:id/posts/:postId/pin', async (c) => {
  const { userId } = c.get('auth');
  const result = await pinTribePost(c.req.param('id'), c.req.param('postId'), userId, true);
  return c.json(result, 200);
});
tribesModule.delete('/:id/posts/:postId/pin', async (c) => {
  const { userId } = c.get('auth');
  const result = await pinTribePost(c.req.param('id'), c.req.param('postId'), userId, false);
  return c.json(result, 200);
});

// POST /api/tribes/:id/moderators — promotion (owner)
tribesModule.post('/:id/moderators', zValidator('json', promoteModeratorSchema), async (c) => {
  const { userId } = c.get('auth');
  const { userId: targetUserId, permissions } = c.req.valid('json');
  const result = await promoteModerator(c.req.param('id'), userId, targetUserId, permissions);
  return c.json(result, 200);
});

// DELETE /api/tribes/:id/moderators/:userId — rétrogradation (owner)
tribesModule.delete('/:id/moderators/:userId', async (c) => {
  const { userId } = c.get('auth');
  const result = await demoteModerator(c.req.param('id'), userId, c.req.param('userId'));
  return c.json(result, 200);
});

// POST /api/tribes/:id/rules — ajout d'une règle (owner)
tribesModule.post('/:id/rules', zValidator('json', createRuleSchema), async (c) => {
  const { userId } = c.get('auth');
  const input = c.req.valid('json');
  const rule = await addTribeRule(c.req.param('id'), userId, input);
  return c.json(rule, 201);
});

// PATCH /api/tribes/:id/rules/:ruleId — modification (owner)
tribesModule.patch('/:id/rules/:ruleId', zValidator('json', patchRuleSchema), async (c) => {
  const { userId } = c.get('auth');
  const input = c.req.valid('json');
  const rule = await updateTribeRule(c.req.param('id'), userId, c.req.param('ruleId'), input);
  return c.json(rule, 200);
});

// DELETE /api/tribes/:id/rules/:ruleId — suppression (owner)
tribesModule.delete('/:id/rules/:ruleId', async (c) => {
  const { userId } = c.get('auth');
  const result = await deleteTribeRule(c.req.param('id'), userId, c.req.param('ruleId'));
  return c.json(result, 200);
});

// POST /api/tribes/:id/report — signaler une tribu
tribesModule.post('/:id/moderator-request', zValidator('json', moderatorRequestSchema), async (c) => {
  const { userId } = c.get('auth');
  const input = c.req.valid('json');
  return c.json(await requestModerator(c.req.param('id'), userId, input.comment), 201);
});

tribesModule.post('/:id/moderator-requests/:requestId/resolve', zValidator('json', z.object({ action: z.enum(['accept', 'decline']), permissions: z.array(z.enum(['deletePosts'])).optional() }).strict()), async (c) => {
  const { userId } = c.get('auth');
  const { action, permissions } = c.req.valid('json');
  return c.json(await resolveModeratorRequest(c.req.param('id'), userId, c.req.param('requestId'), action, permissions), 200);
});

tribesModule.get('/:id/moderator-requests', async (c) => {
  const { userId } = c.get('auth');
  return c.json({ requests: await listModeratorRequests(c.req.param('id'), userId) });
});

tribesModule.post('/:id/report', zValidator('json', reportSchema), async (c) => {
  const { userId } = c.get('auth');
  const { reason } = c.req.valid('json');
  const result = await reportTribe(c.req.param('id'), userId, reason);
  return c.json(result, 200);
});

// POST /api/tribes/:id/posts/:postId/report — signaler un post de tribu
tribesModule.post('/:id/posts/:postId/report', zValidator('json', reportSchema), async (c) => {
  const { userId } = c.get('auth');
  const { reason } = c.req.valid('json');
  const result = await reportTribePost(c.req.param('id'), c.req.param('postId'), userId, reason);
  return c.json(result, 200);
});

// GET /api/tribes/:id/reports — signalements ouverts (moderator+)
tribesModule.get('/:id/reports', zValidator('query', listTribesQuerySchema), async (c) => {
  const { userId } = c.get('auth');
  const { cursor, limit } = c.req.valid('query');
  const result = await listTribeReports(c.req.param('id'), userId, cursor, limit);
  return c.json(result, 200);
});

// POST /api/tribes/:id/reports/:reportId/resolve — décision persistée du modérateur (#243)
tribesModule.post('/:id/reports/:reportId/resolve', zValidator('json', z.object({ action: z.enum(['dismissed', 'actioned']) }).strict()), async (c) => {
  const { userId } = c.get('auth');
  const result = await resolveTribeReport(c.req.param('id'), userId, c.req.param('reportId'), c.req.valid('json').action);
  return c.json(result, 200);
});

// Membres de la tribu (modérateur+)
tribesModule.get('/:id/notifications', async (c) => {
  const { userId } = c.get('auth');
  return c.json({ enabled: await getTribeNotifications(c.req.param('id'), userId) }, 200);
});
tribesModule.patch('/:id/notifications', zValidator('json', z.object({ enabled: z.boolean() }).strict()), async (c) => {
  const { userId } = c.get('auth');
  return c.json({ enabled: await setTribeNotifications(c.req.param('id'), userId, c.req.valid('json').enabled) }, 200);
});

tribesModule.post('/:id/invites', zValidator('json', z.object({ userId: z.string().trim().min(1) }).strict()), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await inviteToTribe(c.req.param('id'), userId, c.req.valid('json').userId), 200);
});

tribesModule.get('/:id/members', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await listTribeMembers(c.req.param('id'), userId), 200);
});

// Sanctions de tribu (modérateur+)
tribesModule.get('/:id/sanctions', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await listSanctions(c.req.param('id'), userId), 200);
});
tribesModule.post('/:id/sanctions', zValidator('json', sanctionSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await sanctionMember(c.req.param('id'), userId, c.req.valid('json')), 201);
});
tribesModule.delete('/:id/sanctions/:userId', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await liftSanction(c.req.param('id'), userId, c.req.param('userId')), 200);
});

// POST /api/tribu/posts/:id/upvote — toggle upvote/downvote
tribuModule.use('*', requireAuth);
tribuModule.post('/posts/:id/upvote', zValidator('json', voteSchema), async (c) => {
  const { userId } = c.get('auth');
  const { value } = c.req.valid('json');
  const result = await votePost(c.req.param('id'), userId, value);
  return c.json(result, 200);
});
