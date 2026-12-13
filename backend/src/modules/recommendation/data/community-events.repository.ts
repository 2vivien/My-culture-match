import { sql } from 'drizzle-orm';
import { db } from '../../../infrastructure/database';

export interface ExploreEventRow {
  id: string; title: string; startsAt: Date; endsAt: Date | null; visibility: string; status: string;
  organizerId: string; tribeId: string | null; placeId: string | null; locationLabel: string | null;
  createdAt: Date; country: string | null; going: number; interested: number;
  myRsvp: 'going' | 'interested' | null; friendsGoing: number;
}

/** Événements à venir des tribus candidates + événements publics (1 requête, filtrage de visibilité en aval). */
export async function fetchEventsForTribes(userId: string, tribeIds: readonly string[]): Promise<ExploreEventRow[]> {
  const list = sql.join(tribeIds.map((id) => sql`${id}`), sql`, `);
  return await db.execute(sql`
    SELECT e.id, e.title, e.starts_at, e.ends_at, e.visibility, e.status, e.organizer_id, e.tribe_id,
      e.place_id, e.location_label, e.created_at, cp.country,
      (SELECT count(*)::int FROM event_rsvps r WHERE r.event_id = e.id AND r.status = 'going') AS going,
      (SELECT count(*)::int FROM event_rsvps r WHERE r.event_id = e.id AND r.status = 'interested') AS interested,
      (SELECT r.status FROM event_rsvps r WHERE r.event_id = e.id AND r.user_id = ${userId}) AS my_rsvp,
      (SELECT count(*)::int FROM event_rsvps r JOIN follows f ON f.following_id = r.user_id
        AND f.follower_id = ${userId} AND f.status = 'ACCEPTED' WHERE r.event_id = e.id AND r.status = 'going') AS friends_going
    FROM events e LEFT JOIN cultural_places cp ON cp.id = e.place_id AND cp.status = 'published'
    WHERE e.status = 'active' AND e.starts_at > now() - interval '3 hours'
      AND (e.visibility = 'public' OR e.tribe_id IN (${list}))
    ORDER BY e.starts_at ASC LIMIT 100
  `) as unknown as ExploreEventRow[];
}
