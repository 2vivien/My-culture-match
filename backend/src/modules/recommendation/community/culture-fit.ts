import type { CommunityConfig } from '../config/community.config';
import { bayes } from './normalize';

/** K = 0,5 si pays ou cultures absents ; sinon bayes(1[pays ∈ cultures], 1) = 6/11 ou 5/11. */
export function cultureFit(country: string | null, cultures: readonly string[], cfg: CommunityConfig): number {
  if (!country || cultures.length === 0) return 0.5;
  return bayes(cultures.includes(country) ? 1 : 0, 1, 0.5, cfg.kShrink);
}
