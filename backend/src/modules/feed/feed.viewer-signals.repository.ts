import { and, eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { userLocationSettings } from '../location/location.schema';
import type { ViewerSignalRows } from './feed.viewer-signals';

const TOPICS_LIMIT = 50;

/**
 * Signaux réels du viewer, en trois requêtes bornées et une seule passe (jamais de N+1).
 * Appelée uniquement quand FEATURE_COMMUNITY_SIGNAL est actif.
 */
export async function fetchViewerSignalRows(userId: string): Promise<ViewerSignalRows> {
  const [joined, follows, settings] = await Promise.all([
    db
      .select({ topic: schema.tribes.topic, joinedAt: schema.tribeMembers.joinedAt })
      .from(schema.tribeMembers)
      .innerJoin(schema.tribes, eq(schema.tribes.id, schema.tribeMembers.tribeId))
      .where(eq(schema.tribeMembers.userId, userId))
      .limit(TOPICS_LIMIT),
    db
      .select({ followingId: schema.follows.followingId })
      .from(schema.follows)
      .where(and(eq(schema.follows.followerId, userId), eq(schema.follows.status, 'ACCEPTED')))
      .limit(1),
    db
      .select({ ghostMode: userLocationSettings.ghostMode, expiresAt: userLocationSettings.expiresAt })
      .from(userLocationSettings)
      .where(eq(userLocationSettings.userId, userId))
      .limit(1),
  ]);
  return { joinedTopics: joined, hasActiveFollow: follows.length > 0, locationSettings: settings[0] ?? null };
}
