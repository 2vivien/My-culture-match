import type { CommunityConfig } from '../config/community.config';
import type { CommunityInput } from './community.types';
import { interestFit } from './interest-fit';
import { tribeSimilarity } from './mmr';
import { clamp01 } from './normalize';

/**
 * Sérendipité = I · unexpectedness · Q, avec unexpectedness = 1 − maxSim(tribu, tribus vues/rejointes).
 * Pose ctx.unexpectedness et ctx.isExploration AVANT le score, et retourne la sérendipité par tribu.
 */
export function assignExploration(inputs: CommunityInput[], cfg: CommunityConfig): Map<string, number> {
  const known = inputs.filter((i) => i.ctx.seenCount > 0 || i.tribe.joined);
  const out = new Map<string, number>();
  for (const input of inputs) {
    const maxSim = known.reduce((m, k) => Math.max(m, tribeSimilarity(k, input)), 0);
    input.ctx.unexpectedness = 1 - clamp01(maxSim);
    const serendipity = interestFit(input.viewer, input.tribe, cfg) * input.ctx.unexpectedness * input.quality.quality;
    out.set(input.tribe.id, serendipity);
    input.ctx.isExploration = serendipity >= cfg.serendipityMin && !input.tribe.joined && input.ctx.seenCount === 0;
  }
  return out;
}
