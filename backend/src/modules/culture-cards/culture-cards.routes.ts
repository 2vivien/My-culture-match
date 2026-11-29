import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { listCultureCardsQuerySchema } from './culture-cards.schemas';
import { listCultureCards } from './culture-cards.service';

export const cultureCardsModule = new Hono();

cultureCardsModule.get('/', zValidator('query', listCultureCardsQuerySchema), (c) => {
  const { category, limit } = c.req.valid('query');
  return c.json({ cards: listCultureCards(category, limit) });
});
