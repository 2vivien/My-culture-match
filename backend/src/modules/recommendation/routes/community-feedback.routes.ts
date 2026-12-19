import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { requireAuth } from '../../auth/require-auth';
import { AppError } from '../../../shared/utils/AppError';
import { rateLimitHit } from '../../../shared/utils/rate-limit';
import { communityFeedbackSchema } from './community-feedback.schemas';
import { removeFeedback, saveFeedback, tribeExists } from '../data/community-feedback.repository';

const communityFeedbackRoutes = new Hono();
communityFeedbackRoutes.use('*', requireAuth);

/** POST /api/explore/tribes/:tribeId/feedback — masquer / ignorer une recommandation. */
communityFeedbackRoutes.post('/explore/tribes/:tribeId/feedback', zValidator('json', communityFeedbackSchema), async (c) => {
  const { userId } = c.get('auth'); const { tribeId } = c.req.param();
  const rl = await rateLimitHit(`community:feedback:${userId}`, 60, 3600);
  if (!rl.allowed) throw AppError.tooMany('Trop de retours communauté', 'COMMUNITY_FEEDBACK_RATE_LIMITED');
  if (!await tribeExists(tribeId)) throw AppError.notFound('Communauté introuvable', 'TRIBE_NOT_FOUND');
  await saveFeedback(userId, tribeId, c.req.valid('json').kind);
  return c.json({ ok: true }, 200);
});

/** DELETE /api/explore/tribes/:tribeId/feedback — annuler le feedback. */
communityFeedbackRoutes.delete('/explore/tribes/:tribeId/feedback', async (c) => {
  const { userId } = c.get('auth'); const { tribeId } = c.req.param();
  await removeFeedback(userId, tribeId);
  return c.json({ ok: true }, 200);
});

export { communityFeedbackRoutes };
