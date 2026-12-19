import type { RankCandidate } from '../community/community.types';
import type { ExploreEventRow } from '../data/community-events.repository';

/** Raisons de tribu : 10 templates validés, jamais de champ non utilisé dans C. */
export function explainTribe(c: RankCandidate): string {
  const p = c.components; const q = c.quality; const ctx = c.ctx;
  if (p.friend >= 0.3) return 'Des personnes que tu suis appartiennent à cette communauté';
  if (p.language >= 0.6 && q.languesActives.some((l) => c.viewer.languages.includes(l.code) && l.n >= 2)) return 'Plusieurs membres parlent ta langue';
  if (p.interest >= 0.6 && c.viewer.joinedTopics.length > 0) return 'Tu suis déjà des communautés sur ce thème';
  if (p.culture >= 6 / 11 && c.viewer.country && c.tribe.cultures.includes(c.viewer.country)) return 'Une langue ou une origine que tu partages';
  if (p.activity >= 0.6 && q.postsPerActive >= 3 && ctx.daysSinceLastPost <= 7) return 'Communauté active en ce moment';
  if (p.distance >= 0.6 && ctx.eventsTotal > 0) return 'Un événement à venir dans ton pays';
  if (q.quality >= 0.7 && q.qDiscussion >= 0.5 && q.qReport >= 0.7) return 'Communauté reconnue pour ses échanges';
  if (p.novelty >= 0.8 && ctx.seenCount === 0) return 'Nouveau pour toi';
  if (c.exploration && p.interest < 0.4 && q.quality >= 0.6) return 'À découvrir hors de tes habitudes';
  return 'Découverte';
}

/** Raison d'événement : 4 templates validés (J), priorité friends > local > communauté > nouveauté. */
export function explainEvent(e: ExploreEventRow, country: string | null, tribeScore: number): string | null {
  if (e.friendsGoing >= 2) return 'Des personnes que tu suis y participent';
  if (country && e.country === country) return 'Un événement dans ton pays';
  if (e.tribeId && tribeScore >= 0.6) return 'Dans une communauté qui te correspond';
  if (Date.now() - e.createdAt.getTime() < 7 * 864e5) return 'Nouvel événement';
  return null;
}

/** DTO additif : aucune coordonnée brute, bucket grossier uniquement. */
export function toExploreEvent(e: ExploreEventRow, reason: string | null) {
  return {
    id: e.id, title: e.title, startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null,
    visibility: e.visibility, status: e.status, tribeId: e.tribeId, placeId: e.placeId,
    locationLabel: e.locationLabel,
    location: e.country ? { country: e.country, bucket: e.country } : null,
    organizer: { id: e.organizerId, name: '', avatar: null },
    going: e.going, interested: e.interested, myRsvp: e.myRsvp, friendsGoing: e.friendsGoing,
    reason,
  };
}
