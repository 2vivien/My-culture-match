import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';
import type { Queue } from 'bullmq';
import type { Context, Next } from 'hono';

/**
 * MÉTRIQUES PROMETHEUS (MP18).
 * - HTTP : http_requests_total + http_request_duration_seconds (histogram)
 * - Métier : posts / messages / matchs / notifications créés
 * - Infra : profondeur des queues BullMQ (gauge, échantillonnée)
 * Le registre est exposé sur GET /metrics au format Prometheus.
 */

const registry = new Registry();

// Métriques Node.js (GC, event loop, mémoire) — démarrées uniquement en
// bootstrap via startNodeMetrics() pour ne pas bloquer la sortie des tests.
export function startNodeMetrics(): void {
  collectDefaultMetrics({ register: registry, prefix: 'mcm_node_' });
}

// ── HTTP ───────────────────────────────────────────────────
export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total des requêtes HTTP par méthode, chemin et statut.',
  labelNames: ['method', 'path', 'status'] as const,
  registers: [registry],
});

export const httpRequestDurationSeconds = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Durée des requêtes HTTP en secondes.',
  labelNames: ['method', 'path', 'status'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
});

// ── MÉTIER ─────────────────────────────────────────────────
export const postsCreatedTotal = new Counter({
  name: 'posts_created_total',
  help: 'Nombre de posts créés.',
  registers: [registry],
});
export const messagesSentTotal = new Counter({
  name: 'messages_sent_total',
  help: 'Nombre de messages envoyés.',
  registers: [registry],
});
export const matchesCreatedTotal = new Counter({
  name: 'matches_created_total',
  help: 'Nombre de matchs mutuels créés (love).',
  registers: [registry],
});
// Love (L8) : compteurs agrégés, sans label utilisateur ni contenu.
export const loveQuestionnairesCompletedTotal = new Counter({
  name: 'love_questionnaires_completed_total',
  help: 'Questionnaires Love complétés pour la première fois.',
  registers: [registry],
});
export const loveAiSearchesTotal = new Counter({
  name: 'love_ai_searches_total',
  help: 'Recherches Love par IA lancées (quota consommé).',
  registers: [registry],
});
export const loveCardsDisplayedTotal = new Counter({
  name: 'love_cards_displayed_total',
  help: 'Cartes de profil Love renvoyées dans la conversation.',
  registers: [registry],
});
/** @deprecated #345 : plus aucune bascule silencieuse vers le legacy ; conservé pour les tableaux existants (reste à 0). */
export const loveV2FallbackTotal = new Counter({
  name: 'love_v2_fallback_total',
  help: 'Bascules du moteur Love V2 vers le chemin legacy après erreur (désactivées depuis #345).',
  registers: [registry],
});

/** #348 : appels au LLM par provider, modèle et issue (ok, timeout, unavailable, invalid_output, refusal). */
export const aiRequestsTotal = new Counter({
  name: 'ai_requests_total',
  help: 'Appels au LLM structuré, par provider, modèle et issue.',
  labelNames: ['provider', 'model', 'outcome'],
  registers: [registry],
});

/** #348 : sorties du LLM rejetées (JSON cassé, champ inconnu) ; l'analyse déterministe prend le relais. */
export const aiInvalidOutputTotal = new Counter({
  name: 'ai_invalid_output_total',
  help: 'Sorties LLM invalides, par provider et modèle.',
  labelNames: ['provider', 'model'],
  registers: [registry],
});

/** #350 : rang regroupé pour les labels Prometheus (1 à 4 = la sélection affichée, puis 5+). */
export function rankBucket(rank: number): string {
  return rank >= 1 && rank <= 4 ? String(rank) : '5+';
}

/** #350 : événements de feedback écrits, par événement, émetteur (client, server) et rang regroupé. */
export const loveFeedbackEventsTotal = new Counter({
  name: 'love_feedback_events_total',
  help: 'Événements de feedback Love rattachés à un snapshot, par événement, émetteur et rang.',
  labelNames: ['event', 'reported_by', 'rank'],
  registers: [registry],
});

/** #350 : recherches confirmées, par issue (results, empty, failed, engine_unavailable). */
export const loveSearchOutcomesTotal = new Counter({
  name: 'love_search_outcomes_total',
  help: 'Recherches Love confirmées, par issue : sélection non vide, vide, échec, moteur indisponible.',
  labelNames: ['outcome'],
  registers: [registry],
});

/** #350 : profils renvoyés par le moteur dans une sélection exécutée, par rang regroupé (dénominateur des taux). */
export const loveSnapshotItemsTotal = new Counter({
  name: 'love_snapshot_items_total',
  help: 'Profils renvoyés par le moteur Love dans les sélections exécutées, par rang.',
  labelNames: ['rank'],
  registers: [registry],
});

/** #350 : événements non enregistrés (aucun snapshot récent pour la paire, candidat hors snapshot, rang falsifié…). */
export const loveFeedbackRejectedTotal = new Counter({
  name: 'love_feedback_rejected_total',
  help: 'Événements de feedback Love écartés, par événement et motif.',
  labelNames: ['event', 'reason'],
  registers: [registry],
});

/** #347 : appels à l'ancienne route /love/swipe, sans sélection. À zéro pendant 7 jours avant le passage en 'enforce'. */
export const loveLegacySwipeCallsTotal = new Counter({
  name: 'love_legacy_swipe_calls_total',
  help: 'Appels à POST /love/swipe (sans snapshot), par mode du flag et action.',
  labelNames: ['mode', 'action'],
  registers: [registry],
});

/** Pannes du moteur Love (hors erreurs métier) : la requête répond 503, sans classement de secours. */
export const loveEngineErrorsTotal = new Counter({
  name: 'love_engine_errors_total',
  help: 'Erreurs techniques du moteur Love ; aucune recommandation n’est produite.',
  labelNames: ['engine'],
  registers: [registry],
});
export const loveRequestsTotal = new Counter({
  name: 'love_requests_total',
  help: 'Requêtes Love par issue : sent, accepted, declined.',
  labelNames: ['outcome'] as const,
  registers: [registry],
});
export const notificationsSentTotal = new Counter({
  name: 'notifications_sent_total',
  help: 'Nombre de notifications créées.',
  registers: [registry],
});
export const communityQualityPagesTotal = new Counter({
  name: 'community_quality_pages_total',
  help: 'Pages de tribus recalculées par l’agrégat qualité nocturne (borne par exécution).',
  registers: [registry],
});

// ── INFRA ──────────────────────────────────────────────────
export const queueDepth = new Gauge({
  name: 'queue_depth',
  help: 'Nombre de jobs en attente (waiting+delayed+paused) par queue BullMQ.',
  labelNames: ['queue'] as const,
  registers: [registry],
});

/** Normalise un chemin pour éviter une cardinalité infinie (ids → /:id). */
const UUID_PATH = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const NUMERIC_PATH = /\/[0-9]+/g;
export function normalizePath(path: string): string {
  // #342 : le token de partage est un secret, jamais une étiquette Prometheus.
  if (/^\/api\/map\/share\/[^/]+$/.test(path)) return '/api/map/share/:token';
  return path.replace(UUID_PATH, '/:id').replace(NUMERIC_PATH, '/:id');
}

/** Middleware : mesure chaque requête HTTP (après réponse). */
export async function metricsMiddleware(c: Context, next: Next): Promise<void> {
  const start = performance.now();
  await next();
  const method = c.req.method;
  const path = normalizePath(c.req.path);
  const status = String(c.res.status);
  httpRequestsTotal.inc({ method, path, status });
  httpRequestDurationSeconds.observe({ method, path, status }, (performance.now() - start) / 1000);
}

/** GET /metrics — rendu texte Prometheus. */
export async function renderMetrics(): Promise<Response> {
  return new Response(await registry.metrics(), {
    headers: { 'content-type': registry.contentType },
  });
}

/** Échantillonne la profondeur des queues BullMQ (intervalle). */
export function startQueueMetricsSampler(
  queues: Array<{ name: string; queue: Queue }>,
  intervalMs = 15_000,
): NodeJS.Timeout {
  const sample = (): void => {
    for (const { name, queue } of queues) {
      queue
        .getJobCounts()
        .then((counts) => {
          const waiting =
            (counts.waiting ?? 0) + (counts.delayed ?? 0) + (counts.paused ?? 0);
          queueDepth.set({ queue: name }, waiting);
        })
        .catch(() => {
          /* queue indisponible : on garde la dernière valeur */
        });
    }
  };
  sample();
  return setInterval(sample, intervalMs);
}
