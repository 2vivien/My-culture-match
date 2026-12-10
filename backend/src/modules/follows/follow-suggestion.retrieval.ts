import { eq, inArray } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { LIMITS } from './follow-suggestion.constants';
import { graphSources } from './follow-suggestion.sources';
import { eventSources, nearbySources } from './follow-suggestion.sources.context';
import type { RetrievalResult, SourceMetadata } from './follow-suggestion.retrieval.types';
import type { SuggestionRow, SuggestionSource, ViewerFeatures } from './follow-suggestion.types';

const FIELDS = {
  id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
  isPrivate: schema.users.isPrivate, values: schema.users.values, criteria: schema.users.criteria,
  languages: schema.users.languages, intention: schema.users.intention, seeking: schema.users.seeking,
  preference: schema.users.preference, diaspora: schema.users.diaspora, familyQuiz: schema.users.familyQuiz,
  bio: schema.users.bio, country: schema.users.country, location: schema.users.location,
  followersCount: schema.users.followersCount, lastLoginAt: schema.users.lastLoginAt, createdAt: schema.users.createdAt,
  bannedAt: schema.users.bannedAt, age: schema.users.age, profileCompleted: schema.users.profileCompleted,
};

/** Retrieval multi-sources borné, union dédupliquée par priorité S1>S3>S4>S2>S5>S6>S7. */
export async function retrieveSuggestions(viewerId: string, now = Date.now()): Promise<RetrievalResult> {
  const [viewerRows, viewerTribes] = await Promise.all([
    db.select({
      ...FIELDS, latitude: schema.users.latitude, longitude: schema.users.longitude,
      locationSharingEnabled: schema.users.locationSharingEnabled,
    }).from(schema.users).where(eq(schema.users.id, viewerId)).limit(1),
    db.select({ tribeId: schema.tribeMembers.tribeId }).from(schema.tribeMembers)
      .where(eq(schema.tribeMembers.userId, viewerId)),
  ]);
  const me = viewerRows[0];
  if (!me) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  const viewer: ViewerFeatures = {
    values: me.values, criteria: me.criteria, languages: me.languages, country: me.country,
    intention: me.intention, seeking: me.seeking, preference: me.preference, diaspora: me.diaspora,
    familyQuiz: me.familyQuiz, bio: me.bio, tribeIds: viewerTribes.map((row) => row.tribeId),
  };
  const [graph, nearby, events] = await Promise.all([
    graphSources(viewerId, viewer),
    nearbySources(viewerId, me.latitude, me.longitude, Boolean(me.locationSharingEnabled)),
    eventSources(viewerId, now),
  ]);
  const tribe = new Set(graph.tribe);
  const pool = new Set(graph.pool);
  const newcomer = new Set(graph.newcomer);
  const seen = new Set<string>();
  const unionIds: string[] = [];
  const add = (ids: Iterable<string>) => { for (const id of ids) if (!seen.has(id)) { seen.add(id); unionIds.push(id); } };
  add(graph.fof.keys()); add(tribe); add(pool); add(newcomer); add(nearby.keys()); add(events.keys()); add(graph.exploration);
  const ids = unionIds.slice(0, LIMITS.union);
  const sourceOf = (id: string): SuggestionSource => graph.fof.has(id) ? 'fof' : tribe.has(id) ? 'tribe'
    : pool.has(id) ? 'pool' : newcomer.has(id) ? 'newcomer' : nearby.has(id) ? 'nearby'
      : events.has(id) ? 'event' : 'exploration';
  if (ids.length === 0) return { viewer, viewerBanned: me.bannedAt !== null, candidates: [], tribes: new Map(), meta: new Map() };
  const mutualIds = [...new Set([...graph.fof.values()].map((value) => value.firstMutualId))].slice(0, LIMITS.mutualUsernames);
  const [rows, known, memberRows] = await Promise.all([
    db.select(FIELDS).from(schema.users).where(inArray(schema.users.id, ids)).limit(LIMITS.union),
    mutualIds.length > 0 ? db.select({ id: schema.users.id, username: schema.users.username }).from(schema.users)
      .where(inArray(schema.users.id, mutualIds)).limit(LIMITS.mutualUsernames)
      : Promise.resolve([] as Array<{ id: string; username: string }>),
    db.select({ userId: schema.tribeMembers.userId, tribeId: schema.tribeMembers.tribeId })
      .from(schema.tribeMembers).where(inArray(schema.tribeMembers.userId, ids)).limit(1000),
  ]);
  const names = new Map(known.map((row) => [row.id, row.username]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const tribes = new Map<string, string[]>();
  for (const row of memberRows) tribes.set(row.userId, [...(tribes.get(row.userId) ?? []), row.tribeId]);
  const candidates = ids.map((id) => byId.get(id)).filter((row): row is SuggestionRow => row !== undefined);
  const meta = new Map<string, SourceMetadata>();
  for (const row of candidates) {
    const mutual = graph.fof.get(row.id);
    const source = sourceOf(row.id);
    meta.set(row.id, {
      source, mutualCount: mutual?.mutualCount ?? 0, firstMutualId: mutual?.firstMutualId ?? null,
      mutualUsername: mutual ? names.get(mutual.firstMutualId) ?? null : null,
      distanceKm: nearby.get(row.id) ?? null, geoAuthorized: nearby.has(row.id),
      sharedRsvpCount: events.get(row.id) ?? 0, exploration: source === 'exploration',
    });
  }
  return { viewer, viewerBanned: me.bannedAt !== null, candidates, tribes, meta };
}
