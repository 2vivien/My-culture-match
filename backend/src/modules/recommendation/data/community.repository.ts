import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { userLocationSettings } from '../../location/location.schema';
import type { QualityRow } from '../community/community.types';

export interface TribeRow { id: string; name: string; tag: string | null; topic: string | null; desc: string | null; createdById: string; memberCount: number; createdAt: Date; visitors: number; avatar: string | null; glow: string }
export interface QualityDbRow extends QualityRow { lastPostAgeDays: number }

/** Tribus éligibles : publiques ou rejointes, créateur non banni, blocage filtré en aval. */
export async function fetchTribes(viewerId: string, limit: number, blocked: ReadonlySet<string>): Promise<TribeRow[]> {
  const rows = await db.execute(sql`
    SELECT t.id, t.name, t.tag, t.topic, t.desc, t.created_by_id, t.member_count, t.created_at, t.visitors, t.avatar, t.glow
    FROM tribes t JOIN users o ON o.id = t.created_by_id AND o.banned_at IS NULL
    WHERE (t.visibility = 'public' OR EXISTS (SELECT 1 FROM tribe_members m WHERE m.tribe_id = t.id AND m.user_id = ${viewerId}))
    ORDER BY t.member_count DESC LIMIT ${limit}
  `) as unknown as TribeRow[];
  return rows.filter((r) => !blocked.has(r.createdById) && r.createdById !== viewerId);
}

/** Vue du viewer : champs déclarés, suivis, tribus rejointes, consentement position. */
export async function fetchViewer(userId: string) {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!u) return null;
  const follows = await db.select({ id: schema.follows.followingId }).from(schema.follows)
    .where(and(eq(schema.follows.followerId, userId), eq(schema.follows.status, 'ACCEPTED')));
  const joined = await db.select({ tribeId: schema.tribeMembers.tribeId, joinedAt: schema.tribeMembers.joinedAt, topic: schema.tribes.topic })
    .from(schema.tribeMembers).innerJoin(schema.tribes, eq(schema.tribes.id, schema.tribeMembers.tribeId))
    .where(eq(schema.tribeMembers.userId, userId));
  const [loc] = await db.select().from(userLocationSettings).where(eq(userLocationSettings.userId, userId)).limit(1);
  return { user: u, follows: follows.map((f) => f.id), joined, locationConsent: Boolean(u.locationSharingEnabled && !loc?.ghostMode && (!loc?.expiresAt || loc.expiresAt.getTime() > Date.now())) };
}

/** Agrégat qualité + âge du dernier post (une requête, pas de N+1). */
export async function fetchQuality(ids: readonly string[]): Promise<Map<string, QualityDbRow>> {
  const out = new Map<string, QualityDbRow>();
  if (ids.length === 0) return out;
  const list = sql.join(ids.map((id) => sql`${id}`), sql`, `);
  const rows = await db.execute(sql`
    SELECT q.tribe_id AS "tribeId", q.computed_at AS "computedAt", q.window_start AS "windowStart", q.member_count_snap AS "memberCount",
      q.age_days AS "ageDays", q.actifs, q.posts_30d AS "posts30d", q.posts_per_active AS "postsPerActive",
      q.reports_30d_weighted AS "reports30dWeighted", q.reports_per_100 AS "reportsPer100", q.retained_90 AS "retained90",
      q.hhi_authors AS "hhiAuthors", q.meaningful_comments AS "meaningfulComments", q.rules_count AS "rulesCount",
      q.mods_count AS "modsCount", q.resolved_90 AS "resolved90", q.q_saine AS "qSaine", q.q_report AS "qReport",
      q.q_retention AS "qRetention", q.q_diversity AS "qDiversity", q.q_discussion AS "qDiscussion",
      q.q_moderation AS "qModeration", q.q_seniority AS "qSeniority", q.q_active_rate AS "qActiveRate",
      q.q_raw AS "qRaw", q.quality, q.langues_actives AS "languesActives", q.culture_codes AS "cultureCodes",
      coalesce((SELECT extract(epoch FROM (now() - max(p.created_at))) / 86400 FROM posts p
        WHERE p.tribe_id = q.tribe_id AND p.status = 'published' AND p.deleted_at IS NULL), 365) AS "lastPostAgeDays"
    FROM community_quality_daily q WHERE q.tribe_id IN (${list})
  `) as unknown as QualityDbRow[];
  for (const r of rows) out.set(r.tribeId, r);
  return out;
}

/** Amis communs (follows ACCEPTED ∩ membres) par tribu, en une requête. */
export async function fetchSharedFriends(userId: string, ids: readonly string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (ids.length === 0) return out;
  const rows = await db.execute(sql`
    SELECT m.tribe_id, count(DISTINCT m.user_id)::int AS n FROM tribe_members m
    JOIN follows f ON f.following_id = m.user_id AND f.follower_id = ${userId} AND f.status = 'ACCEPTED'
    WHERE m.tribe_id IN (${sql.join(ids.map((id) => sql`${id}`), sql`, `)}) GROUP BY m.tribe_id
  `) as unknown as Array<{ tribe_id: string; n: number }>;
  for (const r of rows) out.set(r.tribe_id, r.n);
  return out;
}

export async function fetchFeedback(userId: string): Promise<Array<{ tribeId: string; kind: string }>> {
  return db.select({ tribeId: schema.tribeFeedback.tribeId, kind: schema.tribeFeedback.kind }).from(schema.tribeFeedback).where(eq(schema.tribeFeedback.userId, userId));
}
