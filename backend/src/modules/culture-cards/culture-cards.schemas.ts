import { z } from 'zod';

export const cultureCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.enum(['tradition', 'cuisine', 'musique', 'langue', 'histoire', 'patrimoine']),
  content: z.string(),
  source: z.string().optional(),
  imageUrl: z.string().url().optional(),
});

export type CultureCard = z.infer<typeof cultureCardSchema>;

export const listCultureCardsQuerySchema = z.object({
  category: z.enum(['tradition', 'cuisine', 'musique', 'langue', 'histoire', 'patrimoine']).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
