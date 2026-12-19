import { z } from 'zod';
import { checkinVisibility } from './location.schema';

/**
 * Précision publique : grille de 0,002° (~200 m). L'arrondi est déterministe et appliqué
 * AVANT insertion ; les coordonnées stockées sont servies telles quelles, sans jitter à la lecture.
 */
export const CHECKIN_COORD_GRID_DEG = 0.002;
export function snapCheckinCoordinate(value: number): number {
  return Math.round(value / CHECKIN_COORD_GRID_DEG) * CHECKIN_COORD_GRID_DEG;
}

const latitude = z.number().finite().min(-90).max(90);
const longitude = z.number().finite().min(-180).max(180);
const queryCoord = (min: number, max: number) => z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? Number.NaN : v),
  z.coerce.number().finite().min(min).max(max),
);

/** `expiresAt` client systématiquement rejeté (`.strict()`), l'expiration est calculée côté serveur. */
export const checkinPublishSchema = z.object({
  latitude,
  longitude,
  note: z.string().trim().max(100).nullable().optional().transform((v) => (v ? v : null)),
  visibility: z.enum(checkinVisibility),
  durationMinutes: z.number().int().min(15).max(10080).optional(),
}).strict();

export const checkinQuerySchema = z.object({
  lat: queryCoord(-90, 90),
  lon: queryCoord(-180, 180),
  radiusKm: queryCoord(1, 100).optional().default(25),
}).strict();

export type CheckinPublishInput = z.infer<typeof checkinPublishSchema>;
export type CheckinQuery = z.infer<typeof checkinQuerySchema>;
