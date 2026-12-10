import type { CommunityConfig } from '../config/community.config';
import type { CommunityComponents, CommunityInput, RankCandidate } from './community.types';
import { activityFit } from './activity-fit';
import { clamp01 } from './normalize';
import { cultureFit } from './culture-fit';
import { distanceFit } from './distance-fit';
import { friendOverlap } from './friend-overlap';
import { interestFit } from './interest-fit';
import { languageFit } from './language-fit';
import { novelty } from './novelty';

/** C = Σ w·composantes − pénalités ; R>10 ⇒ 0 ; slot exploration ≤ +0,08·sérendipité. */
export function scoreCommunity(input: CommunityInput, cfg: CommunityConfig): { score: number; components: CommunityComponents } {
  const { tribe, viewer, quality: q, ctx } = input;
  const components: CommunityComponents = {
    interest: interestFit(viewer, tribe, cfg),
    culture: cultureFit(viewer.country, tribe.cultures, cfg),
    language: languageFit(viewer.languages, q.languesActives.map((c) => c.code)),
    friend: friendOverlap(ctx.sharedFriends, viewer.hasFollows, cfg),
    activity: activityFit(q, ctx.daysSinceLastPost, cfg),
    distance: distanceFit(viewer.locationConsent, ctx.eventsSameBucket, ctx.eventsTotal),
    quality: q.quality,
    novelty: novelty(ctx.seenCount, tribe.memberCount, cfg),
  };
  const w = cfg.w;
  let score = clamp01(
    w.interest * components.interest + w.culture * components.culture + w.language * components.language +
    w.friend * components.friend + w.activity * components.activity + w.distance * components.distance +
    w.quality * components.quality + w.novelty * components.novelty -
    cfg.pSeen * clamp01(ctx.seenCount / 2) - cfg.pNeg * clamp01(ctx.negativeFeedback),
  );
  if (q.reportsPer100 > cfg.reportHard) score = 0;
  if (ctx.isExploration) {
    const serendipity = components.interest * clamp01(ctx.unexpectedness) * components.quality;
    if (serendipity >= cfg.serendipityMin) score = clamp01(score + cfg.wSerendipity * serendipity);
  }
  return { score, components };
}

/** Départage total : C↓, Q↓, memberCount borné↓, createdAt↑, id↑. */
export function compareRanked(a: RankCandidate, b: RankCandidate, cfg: CommunityConfig): number {
  return b.score - a.score || b.quality.quality - a.quality.quality ||
    Math.min(b.tribe.memberCount, cfg.sizeCap) - Math.min(a.tribe.memberCount, cfg.sizeCap) ||
    a.tribe.createdAt.localeCompare(b.tribe.createdAt) || a.tribe.id.localeCompare(b.tribe.id);
}
