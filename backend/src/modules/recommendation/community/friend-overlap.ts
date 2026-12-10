import type { CommunityConfig } from '../config/community.config';
import { saturation } from './normalize';

/** F = 1-exp(-k·n), n plafonné à 10 ; 0,5 si le viewer n'a aucun follow (cold start). */
export function friendOverlap(sharedFriends: number, hasFollows: boolean, cfg: CommunityConfig): number {
  if (!hasFollows) return 0.5;
  return saturation(sharedFriends, cfg.kFriend);
}
