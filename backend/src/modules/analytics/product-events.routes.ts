import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { requireAuth } from '../auth/require-auth';
import { PRODUCT_EVENTS } from './product-events.policy';
import { recordProductEvent } from './product-events.service';

const productEventsRoutes = new Hono();
productEventsRoutes.use('*', requireAuth);

/** POST /api/analytics/event — instrumentation best-effort, erreurs standard. */
productEventsRoutes.post('/analytics/event', zValidator('json', z.object({
  event: z.enum(PRODUCT_EVENTS), properties: z.record(z.unknown()).optional(),
}).strict()), async (c) => {
  const { userId } = c.get('auth');
  const { event, properties } = c.req.valid('json');
  await recordProductEvent(userId, event, properties);
  return c.json({ ok: true }, 202);
});

export { productEventsRoutes };
