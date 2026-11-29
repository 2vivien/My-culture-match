import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { requireAuth } from '../auth/require-auth';
import { translateSchema } from './translation.schemas';
import { translateText } from './translation.service';

export const translationModule = new Hono();
translationModule.use('*', requireAuth);

translationModule.post('/translate', zValidator('json', translateSchema), async (c) => {
  const input = c.req.valid('json');
  return c.json(await translateText(input), 200);
});
