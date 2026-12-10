import { blockedCounterparts } from '../../../shared/utils/blocks';
import { getExploreData } from '../../explore/explore.service';
import { canViewEvent } from '../../events/events.policy';
import { mutualFollowIds } from '../../location/location.service';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../config/community.config';
import { compareRanked, scoreCommunity } from '../community/community-score';
import { neutralQuality } from '../community/community-quality';
import { deriveCultures } from '../community/culture-fit';
import type { CommunityInput, RankCandidate } from '../community/community.types';
import { selectDiverse } from '../community/mmr';
import { assignExploration } from '../community/serendipity';
import { visitorCounts, seenCounts, markSeen } from '../data/community.cache';
import { fetchEventsForTribes } from '../data/community-events.repository';
import { fetchFeedback, fetchQuality, fetchSharedFriends, fetchTribes, fetchViewer } from '../data/community.repository';
import { explainEvent, explainTribe, toExploreEvent } from './explore.explain';

const formatCount = (n: number): string => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K` : String(n));

/** Explore V2 : mêmes contrats, tribus classées par C + MMR, clé events additive. */
export async function getRankedExploreData(userId: string, explain = false): Promise<Record<string, unknown>> {
  const base = await getExploreData(userId);
  const blocked = await blockedCounterparts(userId);
  const [viewer, tribes, feedback, mutual] = await Promise.all([
    fetchViewer(userId), fetchTribes(userId, C.feedCandidates * 4, blocked), fetchFeedback(userId), mutualFollowIds(userId),
  ]);
  if (!viewer) return { ...base, events: [] };
  const ids = tribes.map((t) => t.id);
  const [qualities, shared, seen, visitors, events] = await Promise.all([
    fetchQuality(ids), fetchSharedFriends(userId, ids), seenCounts(userId, ids), visitorCounts(ids), fetchEventsForTribes(userId, ids),
  ]);
  const kind = new Map(feedback.map((f) => [f.tribeId, f.kind]));
  const joined = new Set(viewer.joined.map((j) => j.tribeId));
  const visibleEvents = events.filter((e) => !blocked.has(e.organizerId) && canViewEvent({ visibility: e.visibility, isOrganizer: e.organizerId === userId,
    isMutualFollow: mutual.has(e.organizerId), isTribeMember: Boolean(e.tribeId && joined.has(e.tribeId)), blocked: blocked.has(e.organizerId) }));
  const buckets = new Map<string, { same: number; total: number }>();
  for (const e of visibleEvents) if (e.tribeId) {
    const b = buckets.get(e.tribeId) ?? { same: 0, total: 0 }; b.total++;
    if (viewer.user.country && e.country === viewer.user.country) b.same++;
    buckets.set(e.tribeId, b);
  }
  const cultures = new Map<string, string[]>();
  const inputs: CommunityInput[] = tribes.map((t) => {
    const q = qualities.get(t.id) ?? neutralQuality(t.id, t.memberCount);
    cultures.set(t.id, deriveCultures(`${t.topic} ${t.name} ${t.tag} ${t.desc}`, q.cultureCodes, C));
    const bucket = buckets.get(t.id) ?? { same: 0, total: 0 };
    const ctx = { seenCount: seen.get(t.id) ?? 0, negativeFeedback: kind.get(t.id) === 'hide' || kind.get(t.id) === 'report' || kind.get(t.id) === 'mute' ? 1 : kind.get(t.id) === 'pass' ? 0.5 : 0,
      sharedFriends: shared.get(t.id) ?? 0, eventsSameBucket: bucket.same, eventsTotal: bucket.total, daysSinceLastPost: Number(q.lastPostAgeDays ?? 365), unexpectedness: 0, isExploration: false };
    const v = { id: viewer.user.id, values: viewer.user.values ?? [], languages: viewer.user.languages ?? [], country: viewer.user.country, region: viewer.user.region,
      diaspora: viewer.user.diaspora, joinedTopics: viewer.joined.map((j) => ({ token: j.topic ?? '', ageDays: (Date.now() - j.joinedAt.getTime()) / 864e5 })),
      hasFollows: viewer.follows.length > 0, locationConsent: viewer.locationConsent };
    const tribe = { id: t.id, name: t.name, tag: t.tag, topic: t.topic, desc: t.desc, createdAt: t.createdAt.toISOString(), memberCount: t.memberCount,
      cultures: cultures.get(t.id) ?? [], langs: q.languesActives.map((l) => l.code), ownerId: t.createdById, joined: joined.has(t.id) };
    return { tribe, viewer: v, quality: q, ctx };
  });
  assignExploration(inputs, C);
  const candidates: RankCandidate[] = inputs.map((input) => {
    const { score, components } = scoreCommunity(input, C);
    return { ...input, score, components, reason: null, exploration: input.ctx.isExploration,
      horsBulle: components.interest < 0.4 && input.quality.quality >= 0.6 };
  });
  const selected = selectDiverse(candidates, 12, C);
  const chosen = new Set(selected.map((c) => c.tribe.id));
  const more = candidates.filter((c) => !chosen.has(c.tribe.id)).sort((a, b) => compareRanked(a, b, C)).slice(0, 18);
  const rawById = new Map(tribes.map((t) => [t.id, t]));
  const dto = (c: RankCandidate) => { const raw = rawById.get(c.tribe.id); return { id: c.tribe.id, name: c.tribe.name, tag: c.tribe.tag ?? '',
    visitors: formatCount((raw?.visitors ?? 0) + (visitors.get(c.tribe.id) ?? 0)), desc: c.tribe.desc ?? '',
    avatar: raw?.avatar ?? '', joined: c.tribe.joined, glow: raw?.glow ?? 'none', ...(explain ? { reason: explainTribe(c) } : {}) }; };
  const sortedEvents = [...visibleEvents].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || b.friendsGoing - a.friendsGoing ||
    b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id)).slice(0, C.eventLimit);
  const scoreById = new Map(candidates.map((c) => [c.tribe.id, c.score]));
  const out = { ...base, tribes: selected.map(dto), moreTribes: more.map(dto),
    events: sortedEvents.map((e) => toExploreEvent(e, explainEvent(e, viewer.user.country, e.tribeId ? scoreById.get(e.tribeId) ?? 0 : 0))) };
  await markSeen(userId, selected.map((c) => c.tribe.id), C);
  return out;
}
