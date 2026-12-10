import type { CommunityConfig } from '../config/community.config';
import { scoreCommunity } from '../community/community-score';
import { deriveCultures } from '../community/culture-fit';
import { communityPostScore } from '../community/feed-community-signal';
import type { TribeFeatures, ViewerFeatures } from '../community/community.types';
import { fetchQuality, fetchSharedFriends } from '../data/community.repository';

/** Construit C_post pour les tribus des candidats du feed (2 requêtes groupées). */
export async function buildCommunitySignals(userId: string, tribeIds: readonly string[], viewer: ViewerFeatures, cfg: CommunityConfig, sharedFromCaller?: ReadonlyMap<string, number>, enabled = false): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!enabled || tribeIds.length === 0) return out;
  const shared = sharedFromCaller ?? await fetchSharedFriends(userId, tribeIds);
  const qualities = await fetchQuality(tribeIds);
  for (const id of tribeIds) {
    const q = qualities.get(id);
    if (!q) { out.set(id, 0.5); continue; }
    // Signal dégradé volontairement neutre tant que topic/nom/tag/desc/langues/owner de la tribu
    // ne sont pas chargés ici : tokens vides ⇒ interestFit 0,5. Les formules communauté ne changent pas.
    const tribe: TribeFeatures = { id, name: '', tag: null, topic: null, desc: null, createdAt: new Date().toISOString(),
      memberCount: q.memberCount, cultures: deriveCultures('', q.cultureCodes, cfg), langs: q.languesActives.map((l) => l.code), ownerId: '', joined: false };
    const n = shared.get(id) ?? 0;
    const ctx = { seenCount: 0, negativeFeedback: 0, sharedFriends: n, eventsSameBucket: 0, eventsTotal: 0,
      daysSinceLastPost: q.lastPostAgeDays ?? 365, unexpectedness: 0.5, isExploration: false };
    const { score } = scoreCommunity({ tribe, viewer, quality: q, ctx }, cfg);
    out.set(id, communityPostScore(score, q.quality, n, viewer.hasFollows, cfg));
  }
  return out;
}
