import { z } from 'zod';

/** `moderation_appeals.status` : colonne text, défaut 'open' (safety.schema.ts:26, drizzle/0012). */
export const APPEAL_STATUSES = ['open', 'upheld', 'overturned'] as const;
/** Décisions terminales : 'upheld' = sanction maintenue, 'overturned' = sanction annulée. */
export const APPEAL_DECISIONS = ['upheld', 'overturned'] as const;

export type AppealStatus = (typeof APPEAL_STATUSES)[number];
export type AppealDecision = (typeof APPEAL_DECISIONS)[number];

/** GET /api/admin/appeals — même pagination par curseur que GET /api/admin/reports. */
export const listAppealsQuerySchema = z
  .object({
    status: z.enum(APPEAL_STATUSES).optional(),
    cursor: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

/** POST /api/admin/appeals/:id/resolve — tranche l'appel, ne réécrit pas la modération. */
export const resolveAppealSchema = z
  .object({
    decision: z.enum(APPEAL_DECISIONS),
    resolution: z.string().trim().max(500).optional(),
  })
  .strict();
