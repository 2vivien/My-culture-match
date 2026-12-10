import type { CommunityConfig } from '../config/community.config';
import { clamp01, logcap } from './normalize';

/** N = 0,7·(1-vu/3) + 0,3·(1-taille plafonnée/2000). */
export function novelty(seenCount: number, memberCount: number, cfg: CommunityConfig): number {
  return clamp01(0.7 * (1 - clamp01(seenCount / 3)) + 0.3 * (1 - logcap(memberCount, cfg.sizeCap)));
}
