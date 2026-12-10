/** Matchs Love actifs — extraction move-only depuis love.service. */
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { viewableFieldsFor } from '../consent/consent.service';
import { blockedIds } from './legacy/love-legacy.shared';
import { computeAge, maskForViewer } from './love.rules';
import type { LoveCandidateDto } from './love.types';

export async function getActiveLoveMatches(userId: string): Promise<{ candidates: Array<LoveCandidateDto & { connected: boolean; conversationId: string | null }> }> {
  const rows = await db.select({ candidateId: schema.loveMatches.candidateId, conversationId: schema.loveMatches.conversationId, matchScore: schema.loveMatches.matchScore })
    .from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.isMutual, true)));
  if (rows.length === 0) return { candidates: [] };
  const blockedSet = new Set(await blockedIds(userId));
  const activeRows = rows.filter((r) => !blockedSet.has(r.candidateId));
  if (activeRows.length === 0) return { candidates: [] };
  const ids = activeRows.map((r) => r.candidateId);
  const users = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
    bio: schema.users.bio, country: schema.users.country, location: schema.users.location,
    gender: schema.users.gender, birthdate: schema.users.birthdate,
  }).from(schema.users).where(and(inArray(schema.users.id, ids), isNull(schema.users.bannedAt)));
  const access = await viewableFieldsFor(userId, users.map((u) => u.id));
  const byId = new Map(users.map((u) => [u.id, maskForViewer(u, access.get(u.id) ?? { profile: false, photos: false, country: false })]));
  return {
    candidates: activeRows.flatMap((r) => {
      const u = byId.get(r.candidateId);
      if (!u) return [];
      return [{
        id: u.id, name: u.name, username: u.username, avatar: u.avatar, bio: u.bio,
        location: u.location, country: u.country, gender: u.gender, age: computeAge(u.birthdate),
        matchScore: r.matchScore, sharedValues: [], connected: true, conversationId: r.conversationId,
      }];
    }),
  };
}
