import type { CommunityConfig } from '../config/community.config';
import type { QualityRow } from './community.types';
import { bayes, clamp01, decay, logcap } from './normalize';

/** A = 0,5·activité/actif + 0,3·fraîcheur du dernier post + 0,2·rétention. */
export function activityFit(q: QualityRow, daysSinceLastPost: number, cfg: CommunityConfig): number {
  const a1 = logcap(q.postsPerActive, cfg.postLogCap);
  const a2 = decay(daysSinceLastPost, cfg.halfLife.activity);
  const a3 = bayes(q.retained90, Math.min(q.actifs, 40), 0.5, cfg.kShrink);
  return clamp01(0.5 * a1 + 0.3 * a2 + 0.2 * a3);
}
