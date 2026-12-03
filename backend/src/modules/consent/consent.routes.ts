import { Hono } from 'hono';
import { requireAuth } from '../auth/require-auth';
import { getConsentSettings, updateConsentSettings } from './consent.service';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';

const visibility = z.enum(['nobody', 'friends', 'friends_of_friends', 'nearby', 'everyone']);
const consentPatchSchema = z.object({
  discoveryVisibility: visibility.optional(),
  requestVisibility: visibility.optional(),
  loveLikeVisibility: visibility.optional(),
  contactVisibility: visibility.optional(),
  profileVisibility: visibility.optional(),
  photosVisibility: visibility.optional(),
  countryVisibility: visibility.optional(),
  friendshipEnabled: z.boolean().optional(),
  loveEnabled: z.boolean().optional(),
  loveProposalEnabled: z.boolean().optional(),
}).strict();

const consentRoutes = new Hono();
consentRoutes.use('*', requireAuth);

consentRoutes.get('/consent/settings', async (c) => {
  const { userId } = c.get('auth');
  return c.json({ success: true, settings: await getConsentSettings(userId) });
});

consentRoutes.patch('/consent/settings', zValidator('json', consentPatchSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json({ success: true, settings: await updateConsentSettings(userId, c.req.valid('json')) });
});

export { consentRoutes };
