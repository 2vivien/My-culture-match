import { AppError } from '../../shared/utils/AppError';
import { rateLimitHit } from '../../shared/utils/rate-limit';

const FOLLOW_PER_HOUR = 30;
const FOLLOW_PER_DAY = 200;

/** Anti-spam : 30 actions/heure et 200/jour par compte (Redis, fenêtre fixe). */
export async function enforceFollowRateLimit(userId: string): Promise<void> {
  const [hour, day] = await Promise.all([
    rateLimitHit(`follow:hour:${userId}`, FOLLOW_PER_HOUR, 60 * 60),
    rateLimitHit(`follow:day:${userId}`, FOLLOW_PER_DAY, 24 * 60 * 60),
  ]);
  if (!hour.allowed || !day.allowed) {
    throw AppError.tooMany('Trop d’actions d’abonnement, réessaie plus tard', 'FOLLOW_RATE_LIMITED');
  }
}
