import { z } from 'zod';

/**
 * Détails facultatifs d'une situation amoureuse. Les statuts sont des chaînes
 * libres côté API : les 11 options sont imposées par le client.
 */
export const situationDetailsSchema = z
  .object({
    partnerName: z.string().trim().max(80).nullable().optional(),
    partnerSince: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format AAAA-MM-JJ')
      .nullable()
      .optional(),
    partnerId: z.string().trim().max(64).nullable().optional(),
    partnerHandle: z.string().trim().max(30).nullable().optional(),
  })
  .strict();

export type SituationDetails = z.infer<typeof situationDetailsSchema>;
