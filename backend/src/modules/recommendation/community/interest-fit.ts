import type { CommunityConfig } from '../config/community.config';
import type { TribeFeatures, ViewerFeatures } from './community.types';
import { normTokens, weightedJaccard } from './normalize';

/** I = Jaccard pondéré des tokens. Poids max par token, diaspore incluse, jamais de K. */
export function interestFit(viewer: ViewerFeatures, tribe: TribeFeatures, cfg: CommunityConfig): number {
  const wu: Record<string, number> = {}; const wt: Record<string, number> = {};
  const put = (target: Record<string, number>, tokens: string[], weight: number): void => {
    for (const t of tokens) target[t] = Math.max(target[t] ?? 0, weight);
  };
  put(wu, normTokens(viewer.values.join(' ')), 1);
  put(wu, normTokens(viewer.languages.join(' ')), 0.8);
  put(wu, normTokens(viewer.diaspora), 1);
  for (const j of viewer.joinedTopics) put(wu, normTokens(j.token), 1.2 * Math.exp(-Math.max(0, j.ageDays) / cfg.halfLife.interests));
  put(wt, normTokens(tribe.topic), 1);
  put(wt, normTokens(tribe.name), 1);
  put(wt, normTokens(tribe.tag), 1);
  put(wt, normTokens(tribe.desc), 0.5);
  if (Object.keys(wu).length === 0 || Object.keys(wt).length === 0) return 0.5;
  return weightedJaccard(wu, wt);
}
