import { sql } from 'drizzle-orm';
import { db } from '../../infrastructure/database';
import { aiRequestsTotal, loveEngineErrorsTotal } from '../../infrastructure/monitoring/metrics';
import { computeFunnel, type LoveFunnel, type LoveRawCounts } from './love.metrics';
import { LOVE_REQUEST_TTL_DAYS } from './love.service';

export interface LoveMetricsSummary {
  generatedAt: string;
  requestTtlDays: number;
  funnel: LoveFunnel;
  /** Recherches IA et cartes affichées : compteurs Prometheus (GET /metrics), non persistés en base. */
  prometheus: { searches: string; cardsDisplayed: string };
  /** #350-c : pilotage du matching sur la période (vues love_searches_daily_v et love_rank_funnel_daily_v). */
  matching: LoveMatchingMetrics;
  /**
   * #350-c : erreurs du moteur et du LLM depuis le démarrage de ce processus (compteurs Prometheus).
   * Valeurs propres à l'instance qui répond, remises à zéro à chaque déploiement : la vue complète
   * est dans Prometheus (love_engine_errors_total, ai_requests_total).
   */
  errors: { since: string; engine: number; ai: Record<string, number> };
}

export type LoveRankRow = {
  rank: string; returned: number; rendered: number; seen: number; profileOpened: number;
  accepted: number; requestsSent: number; matched: number; passed: number; deferred: number;
  /** Acceptation rapportée aux profils vus (null sans vue enregistrée). */
  acceptanceRate: number | null;
};

export type LoveMatchingMetrics = {
  periodDays: number;
  searches: { executed: number; empty: number; failed: number; emptyRate: number | null };
  returned: number; rendered: number; seen: number;
  /** Rendus / renvoyés ; vus / renvoyés. */
  renderRate: number | null; viewRate: number | null;
  requestsSent: number; passed: number; deferred: number;
  byRank: LoveRankRow[];
};

const processStartedAt = new Date().toISOString();
const ratio = (num: number, den: number): number | null => (den > 0 ? Math.round((num / den) * 1000) / 1000 : null);
const rowsOf = (result: unknown) => (Array.isArray(result) ? result : (result as { rows?: unknown[] }).rows ?? []) as Array<Record<string, unknown>>;
const RANK_ORDER = ['1', '2', '3', '4', '5+'];

export async function getLoveMatchingMetrics(periodDays = 30): Promise<LoveMatchingMetrics> {
  const [searchRes, rankRes] = await Promise.all([
    db.execute(sql`
      SELECT coalesce(sum(executed), 0)::int AS executed, coalesce(sum(empty), 0)::int AS empty, coalesce(sum(failed), 0)::int AS failed
      FROM love_searches_daily_v WHERE day > current_date - ${periodDays}::int`),
    db.execute(sql`
      SELECT rank_bucket, sum(returned)::int AS returned, sum(rendered)::int AS rendered, sum(seen)::int AS seen,
             sum(profile_opened)::int AS profile_opened, sum(accepted)::int AS accepted, sum(requests_sent)::int AS requests_sent,
             sum(matched)::int AS matched, sum(passed)::int AS passed, sum(deferred)::int AS deferred
      FROM love_rank_funnel_daily_v WHERE day > current_date - ${periodDays}::int GROUP BY rank_bucket`),
  ]);
  const s = rowsOf(searchRes)[0] ?? {};
  const executed = Number(s.executed ?? 0); const empty = Number(s.empty ?? 0); const failed = Number(s.failed ?? 0);
  const byRank: LoveRankRow[] = rowsOf(rankRes).map((r) => {
    const seen = Number(r.seen ?? 0); const accepted = Number(r.accepted ?? 0);
    return {
      rank: String(r.rank_bucket), returned: Number(r.returned ?? 0), rendered: Number(r.rendered ?? 0), seen,
      profileOpened: Number(r.profile_opened ?? 0), accepted, requestsSent: Number(r.requests_sent ?? 0), matched: Number(r.matched ?? 0),
      passed: Number(r.passed ?? 0), deferred: Number(r.deferred ?? 0), acceptanceRate: ratio(accepted, seen),
    };
  }).sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));
  const total = (key: keyof LoveRankRow) => byRank.reduce((n, r) => n + (r[key] as number), 0);
  const returned = total('returned');
  return {
    periodDays,
    searches: { executed, empty, failed, emptyRate: ratio(empty, executed) },
    returned, rendered: total('rendered'), seen: total('seen'),
    renderRate: ratio(total('rendered'), returned), viewRate: ratio(total('seen'), returned),
    requestsSent: total('requestsSent'), passed: total('passed'), deferred: total('deferred'),
    byRank,
  };
}

async function errorCounts(): Promise<LoveMetricsSummary['errors']> {
  const [engine, ai] = await Promise.all([loveEngineErrorsTotal.get(), aiRequestsTotal.get()]);
  const byOutcome: Record<string, number> = {};
  for (const v of ai.values) {
    const outcome = String(v.labels.outcome ?? 'unknown');
    if (outcome !== 'ok') byOutcome[outcome] = (byOutcome[outcome] ?? 0) + v.value;
  }
  return { since: processStartedAt, engine: engine.values.reduce((n, v) => n + v.value, 0), ai: byOutcome };
}

/**
 * Synthèse admin : agrégats SQL uniquement (aucun identifiant ni contenu renvoyé).
 * Une réponse = ligne inverse (candidat → émetteur) existante dans love_matches.
 */
export async function getLoveMetricsSummary(periodDays = 30): Promise<LoveMetricsSummary> {
  const ttl = LOVE_REQUEST_TTL_DAYS;
  const result = await db.execute(sql`
    SELECT
      (SELECT count(*)::int FROM love_matches WHERE action = 'like') AS likes,
      (SELECT (count(*) / 2)::int FROM love_matches WHERE is_mutual) AS matches,
      (SELECT count(*)::int FROM love_matches p
         WHERE p.action = 'pass'
           AND EXISTS (SELECT 1 FROM love_matches l WHERE l.user_id = p.candidate_id AND l.candidate_id = p.user_id AND l.action = 'like' AND NOT l.is_mutual)) AS declined,
      (SELECT count(*)::int FROM love_matches l
         WHERE l.action = 'like' AND NOT l.is_mutual
           AND l.created_at <= now() - make_interval(days => ${ttl})
           AND NOT EXISTS (SELECT 1 FROM love_matches r WHERE r.user_id = l.candidate_id AND r.candidate_id = l.user_id)) AS expired,
      (SELECT count(*)::int FROM love_matches l
         WHERE l.action = 'like' AND NOT l.is_mutual
           AND l.created_at > now() - make_interval(days => ${ttl})
           AND NOT EXISTS (SELECT 1 FROM love_matches r WHERE r.user_id = l.candidate_id AND r.candidate_id = l.user_id)) AS pending,
      (SELECT count(*)::int FROM love_profiles) AS questionnaires
  `);
  const row = rowsOf(result)[0] ?? {};
  const raw: LoveRawCounts = {
    likes: Number(row.likes ?? 0),
    matches: Number(row.matches ?? 0),
    declined: Number(row.declined ?? 0),
    expired: Number(row.expired ?? 0),
    pending: Number(row.pending ?? 0),
    questionnairesCompleted: Number(row.questionnaires ?? 0),
  };
  return {
    generatedAt: new Date().toISOString(),
    requestTtlDays: ttl,
    funnel: computeFunnel(raw),
    prometheus: { searches: 'love_ai_searches_total', cardsDisplayed: 'love_cards_displayed_total' },
    matching: await getLoveMatchingMetrics(periodDays),
    errors: await errorCounts(),
  };
}
