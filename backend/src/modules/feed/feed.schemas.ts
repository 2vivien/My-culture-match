import { z } from 'zod';

/** GET /api/feed */
export const listFeedQuerySchema = z
  .object({
    filter: z.enum(['following', 'for-you', 'popular', 'new', 'tribes']).default('following'),
    limit: z.coerce.number().int().min(1).max(50).default(30),
    cursor: z
      .string()
      .regex(/^[A-Za-z0-9_-]+$/, 'cursor invalide')
      .optional(),
  })
  .strict();
