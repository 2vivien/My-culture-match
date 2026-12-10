import { sql } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../config/community.config';
import { qualitySignals } from '../community/community-quality';
import type { CodeCount, QualityRow } from '../community/community.types';
import { countryCode } from '../community/normalize';
interface RawRow {
  tribe_id: string; member_count: number; age_days: number; actifs: number; posts_30d: number;
  reports_weighted: number; retained: number; hhi: number; meaningful: number;
  rules: number; mods: number; resolved: number;
}
const num = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
/**
 * Recalcule l'agrégat qualité d'une PAGE de tribus (une passe, écritures en lot).
 * La borne et le curseur sont gérés par `community-quality.batch.ts` : ne jamais appeler
 * cette fonction avec la liste complète des tribus.
 */
export async function recomputeQualityForTribes(ids: readonly string[], now: Date): Promise<number> {
  if (ids.length === 0) return 0;
  const list = sql.join(ids.map((id) => sql`${id}`), sql`, `); const at = now.toISOString();
  const rows = await db.execute(sql`
    WITH active AS (SELECT m.tribe_id,
      count(DISTINCT m.user_id) FILTER (WHERE EXISTS (SELECT 1 FROM posts p WHERE p.author_id = m.user_id AND p.tribe_id = m.tribe_id AND p.status = 'published' AND p.deleted_at IS NULL AND p.created_at > ${at}::timestamptz - interval '30 days'))::int AS n,
      count(DISTINCT m.user_id) FILTER (WHERE m.joined_at < ${at}::timestamptz - interval '90 days')::int AS older_n,
      count(DISTINCT m.user_id) FILTER (WHERE m.joined_at < ${at}::timestamptz - interval '90 days' AND EXISTS (SELECT 1 FROM posts p WHERE p.author_id = m.user_id AND p.tribe_id = m.tribe_id AND p.status = 'published' AND p.deleted_at IS NULL AND p.created_at > ${at}::timestamptz - interval '30 days'))::int AS older_active
      FROM tribe_members m JOIN users u ON u.id = m.user_id AND u.banned_at IS NULL
      WHERE m.tribe_id IN (${list}) AND NOT EXISTS (SELECT 1 FROM tribe_sanctions s WHERE s.tribe_id = m.tribe_id AND s.user_id = m.user_id AND s.kind IN ('ban','mute') AND (s.expires_at IS NULL OR s.expires_at > ${at}::timestamptz)) GROUP BY m.tribe_id),
    ap AS (SELECT p.tribe_id, p.author_id, least(count(*), 10)::int c FROM posts p WHERE p.tribe_id IN (${list}) AND p.status = 'published' AND p.deleted_at IS NULL AND p.created_at > ${at}::timestamptz - interval '30 days' GROUP BY 1, 2),
    hhi AS (SELECT tribe_id, sum(c * c)::float / nullif(power(sum(c), 2), 0) AS h FROM ap GROUP BY 1),
    posts AS (SELECT p.tribe_id, count(*)::int n FROM posts p WHERE p.tribe_id IN (${list}) AND p.status = 'published' AND p.deleted_at IS NULL AND p.created_at > ${at}::timestamptz - interval '30 days' GROUP BY 1),
    rep AS (SELECT r.target_id AS tribe_id, sum(CASE WHEN r.created_at > ${at}::timestamptz - interval '30 days' THEN CASE r.status WHEN 'actioned' THEN 1.0 WHEN 'open' THEN 0.5 ELSE 1.0 END ELSE 0 END)::float w, count(*)::int n90, count(*) FILTER (WHERE r.status = 'actioned')::int a90 FROM reports r WHERE r.target_type = 'tribe' AND r.target_id IN (${list}) AND r.created_at > ${at}::timestamptz - interval '90 days' GROUP BY 1),
    prep AS (SELECT p.tribe_id, sum(CASE WHEN r.created_at > ${at}::timestamptz - interval '30 days' THEN CASE r.status WHEN 'actioned' THEN 1.0 WHEN 'open' THEN 0.5 ELSE 1.0 END ELSE 0 END)::float w, count(*)::int n90, count(*) FILTER (WHERE r.status = 'actioned')::int a90 FROM reports r JOIN posts p ON p.id = r.target_id WHERE r.target_type = 'post' AND p.tribe_id IN (${list}) AND r.created_at > ${at}::timestamptz - interval '90 days' GROUP BY 1),
    cm AS (SELECT p.tribe_id, count(*)::int n, count(*) FILTER (WHERE length(coalesce(c.text, '')) >= 40 AND c.status = 'published')::int good FROM comments c JOIN posts p ON p.id = c.post_id WHERE p.tribe_id IN (${list}) AND c.created_at > ${at}::timestamptz - interval '30 days' GROUP BY 1)
    SELECT t.id AS tribe_id, t.member_count, greatest(0, extract(epoch from (${at}::timestamptz - t.created_at)) / 86400)::int AS age_days,
      coalesce(a.n, 0)::int AS actifs, coalesce(p.n, 0)::int AS posts_30d, coalesce(r.w, 0) + coalesce(pr.w, 0) AS reports_weighted,
      coalesce(a.older_active::float / nullif(a.older_n, 0), 0) AS retained, coalesce(h.h, 0) AS hhi,
      coalesce(cm.good::float / nullif(cm.n, 0), 0.5) AS meaningful,
      (SELECT count(*)::int FROM tribe_rules WHERE tribe_id = t.id) AS rules,
      (SELECT count(*)::int FROM tribe_moderators WHERE tribe_id = t.id) AS mods,
      coalesce((coalesce(r.a90, 0) + coalesce(pr.a90, 0))::float / nullif(coalesce(r.n90, 0) + coalesce(pr.n90, 0), 0), 1) AS resolved
    FROM tribes t LEFT JOIN active a ON a.tribe_id = t.id LEFT JOIN posts p ON p.tribe_id = t.id
    LEFT JOIN hhi h ON h.tribe_id = t.id LEFT JOIN rep r ON r.tribe_id = t.id LEFT JOIN prep pr ON pr.tribe_id = t.id
    LEFT JOIN cm ON cm.tribe_id = t.id WHERE t.id IN (${list})
  `) as unknown as RawRow[];
  const users = await db.execute(sql`
    SELECT m.tribe_id, u.languages, u.country FROM tribe_members m JOIN users u ON u.id = m.user_id AND u.banned_at IS NULL
    JOIN consent_settings cs ON cs.user_id = m.user_id AND cs.discovery_visibility = 'everyone' WHERE m.tribe_id IN (${list})
      AND NOT EXISTS (SELECT 1 FROM tribe_sanctions s WHERE s.tribe_id = m.tribe_id AND s.user_id = m.user_id AND s.kind IN ('ban','mute') AND (s.expires_at IS NULL OR s.expires_at > ${at}::timestamptz))
      AND EXISTS (SELECT 1 FROM posts p WHERE p.author_id = m.user_id AND p.tribe_id = m.tribe_id AND p.status = 'published' AND p.deleted_at IS NULL AND p.created_at > ${at}::timestamptz - interval '30 days')
  `) as unknown as Array<{ tribe_id: string; languages: string[] | null; country: string | null }>;
  const langs = new Map<string, Map<string, number>>(); const cultures = new Map<string, Map<string, number>>();
  for (const u of users) {
    const l = langs.get(u.tribe_id) ?? new Map<string, number>(); langs.set(u.tribe_id, l);
    const c = cultures.get(u.tribe_id) ?? new Map<string, number>(); cultures.set(u.tribe_id, c);
    for (const code of new Set(u.languages ?? [])) l.set(code, (l.get(code) ?? 0) + 1);
    const code = countryCode(u.country, C.countries); if (code) c.set(code, (c.get(code) ?? 0) + 1); }
  const top = (m: Map<string, number>, ratio: number, limit: number, n: number): CodeCount[] =>
    [...m.entries()].filter(([, v]) => v >= Math.max(2, Math.ceil(ratio * n))).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([code, n2]) => ({ code, n: n2 }));
  const values: QualityRow[] = rows.map((r) => {
    const actifs = num(r.actifs); const memberCount = num(r.member_count);
    const raw = { actifs, memberCount, ageDays: num(r.age_days), posts30d: num(r.posts_30d),
      postsPerActive: num(r.posts_30d) / Math.max(actifs, 1),
      reports30dWeighted: num(r.reports_weighted), reportsPer100: 100 * num(r.reports_weighted) / Math.max(actifs, 10),
      retained90: num(r.retained), hhiAuthors: num(r.hhi), meaningfulComments: num(r.meaningful),
      rulesCount: num(r.rules), modsCount: num(r.mods), resolved90: num(r.resolved) };
    return { ...raw, ...qualitySignals(raw, C), tribeId: r.tribe_id, computedAt: now, windowStart: new Date(now.getTime() - 30 * 864e5),
      languesActives: top(langs.get(r.tribe_id) ?? new Map(), C.langMinRatio, C.langTop, actifs), cultureCodes: top(cultures.get(r.tribe_id) ?? new Map(), C.cultureMinRatio, C.cultureTop, actifs) };
  });
  const e = (col: string) => sql.raw(`excluded.${col}`);
  for (let i = 0; i < values.length; i += 200) {
    await db.insert(schema.communityQualityDaily).values(values.slice(i, i + 200))
      .onConflictDoUpdate({ target: schema.communityQualityDaily.tribeId, set: {
        computedAt: sql`now()`, windowStart: e('window_start'), memberCountSnap: e('member_count_snap'), ageDays: e('age_days'),
        actifs: e('actifs'), posts30d: e('posts_30d'), postsPerActive: e('posts_per_active'), reports30dWeighted: e('reports_30d_weighted'),
        reportsPer100: e('reports_per_100'), retained90: e('retained_90'), hhiAuthors: e('hhi_authors'), meaningfulComments: e('meaningful_comments'),
        rulesCount: e('rules_count'), modsCount: e('mods_count'), resolved90: e('resolved_90'), qSaine: e('q_saine'), qReport: e('q_report'),
        qRetention: e('q_retention'), qDiversity: e('q_diversity'), qDiscussion: e('q_discussion'), qModeration: e('q_moderation'),
        qSeniority: e('q_seniority'), qActiveRate: e('q_active_rate'), qRaw: e('q_raw'), quality: e('quality'),
        languesActives: e('langues_actives'), cultureCodes: e('culture_codes'),
      } });
  }
  return values.length;
}
