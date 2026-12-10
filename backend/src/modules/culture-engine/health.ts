import { and, eq, gte, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';

/**
 * Noms des métriques réellement calculées : ils décrivent la mesure, pas une
 * vertu. Les sigles L01-L12 du document produit sont des principes, pas des
 * mesures. L02/L04/L10/L12 ne sont pas calculées ; L07 était un 0 constant et
 * a été retiré du payload plutôt que présenté comme une mesure.
 */
export type HealthMetricName =
  | 'flaggedAllPostsRatio'
  | 'reportsWeeklyRatio'
  | 'flaggedWeeklyCount'
  | 'completedProfilesCount'
  | 'mutualMatchesCount'
  | 'openReportsCount'
  | 'flaggedWeeklyRatio';

function dayString(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Métriques de santé quotidiennes, stockées dans `health_metrics` (upsert sur
 * (metric, day)). Chaque clé correspond exactement à la formule ci-dessous.
 */
export async function computeHealthMetrics(day = new Date()): Promise<Record<HealthMetricName, number>> {
  const weekAgo = new Date(day.getTime() - 7 * 24 * 60 * 60 * 1000);
  const dayLabel = dayString(day);

  const [postsWeek, flaggedWeek, postsTotal, openReports, reportsWeek, usersActive, matches] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(schema.posts).where(gte(schema.posts.createdAt, weekAgo)),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.posts).where(and(eq(schema.posts.status, 'flagged'), gte(schema.posts.createdAt, weekAgo))),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.posts),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.reports).where(eq(schema.reports.status, 'open')),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.reports).where(gte(schema.reports.createdAt, weekAgo)),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.users).where(eq(schema.users.profileCompleted, true)),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.loveMatches).where(eq(schema.loveMatches.isMutual, true)),
  ]);

  const postsW = postsWeek[0]!.count;
  const flaggedW = flaggedWeek[0]!.count;
  const reportsW = reportsWeek[0]!.count;
  const totalPosts = postsTotal[0]!.count;

  const metrics: Record<HealthMetricName, number> = {
    // Posts flagged de la semaine / total des posts (toutes dates) — pas une diversité.
    flaggedAllPostsRatio: totalPosts > 0 ? flaggedW / totalPosts : 0,
    // Signalements de la semaine / posts publiés de la semaine.
    reportsWeeklyRatio: postsW > 0 ? reportsW / Math.max(postsW, 1) : 0,
    flaggedWeeklyCount: flaggedW,
    completedProfilesCount: usersActive[0]!.count,
    mutualMatchesCount: matches[0]!.count,
    openReportsCount: openReports[0]!.count,
    flaggedWeeklyRatio: postsW > 0 ? flaggedW / Math.max(postsW, 1) : 0,
  };

  await storeHealthMetrics(metrics, dayLabel);
  return metrics;
}

/** Upsert des métriques dans la table health_metrics. */
export async function storeHealthMetrics(metrics: Record<string, number>, day: string): Promise<void> {
  await db
    .insert(schema.healthMetrics)
    .values(Object.entries(metrics).map(([metric, value]) => ({ metric, value, day, details: {} })))
    .onConflictDoUpdate({
      target: [schema.healthMetrics.metric, schema.healthMetrics.day],
      set: { value: sql`excluded.value` },
    });
}

export async function getLastHealthMetrics(): Promise<Record<string, number>> {
  const rows = await db
    .select({ metric: schema.healthMetrics.metric, value: schema.healthMetrics.value })
    .from(schema.healthMetrics)
    .orderBy(schema.healthMetrics.createdAt);
  const out: Record<string, number> = {};
  for (const row of rows) out[row.metric] = row.value;
  return out;
}
