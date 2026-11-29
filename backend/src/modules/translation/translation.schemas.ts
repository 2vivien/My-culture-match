import { z } from 'zod';

export const translateSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  targetLang: z.string().trim().min(2).max(10),
  sourceLang: z.string().trim().min(2).max(10).optional(),
});

export type TranslateInput = z.infer<typeof translateSchema>;
