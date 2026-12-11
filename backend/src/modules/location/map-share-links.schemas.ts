import { z } from 'zod';

const latitude = z.number().finite().min(-90).max(90);
const longitude = z.number().finite().min(-180).max(180);

/**
 * #342 — `.strict()` rejette tout champ client `expiresAt`, `revokedAt`, `token` ou `ownerId` :
 * l'expiration est calculée côté serveur et le secret est généré côté serveur.
 */
export const createShareLinkSchema = z.object({
  latitude,
  longitude,
  note: z.string().trim().max(60).nullable().optional().transform((v) => (v ? v : null)),
  durationMinutes: z.number().int().min(15).max(1440).optional().default(120),
}).strict();

export type CreateShareLinkInput = z.infer<typeof createShareLinkSchema>;
