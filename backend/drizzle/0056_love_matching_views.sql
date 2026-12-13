-- #350-c — Vues de pilotage du matching Love (agrégats seulement, aucun identifiant exposé).
-- Source : matching_snapshots / matching_snapshot_items (ce que le moteur a renvoyé) et
-- matching_feedback_events (ce qui a été rendu, vu, et ce que la personne a fait ensuite).
-- Rang regroupé : 1 à 4 (la sélection affichée), puis « 5+ ».

-- Recherches par jour et version d'algorithme : exécutées, vides, échouées, profils renvoyés.
CREATE OR REPLACE VIEW "love_searches_daily_v" AS
SELECT
  date_trunc('day', coalesce(s."executed_at", s."created_at"))::date AS "day",
  coalesce(s."algorithm_version", 'unknown') AS "algorithm_version",
  count(*) FILTER (WHERE s."status" = 'executed')::int AS "executed",
  count(*) FILTER (WHERE s."status" = 'executed' AND s."result_count" = 0)::int AS "empty",
  count(*) FILTER (WHERE s."status" = 'failed')::int AS "failed",
  coalesce(sum(s."result_count") FILTER (WHERE s."status" = 'executed'), 0)::int AS "returned"
FROM "matching_snapshots" s
WHERE s."status" IN ('executed', 'failed')
GROUP BY 1, 2;
--> statement-breakpoint
-- Entonnoir par jour d'exécution et par rang : renvoyés, rendus, vus, fiches, puis actions.
CREATE OR REPLACE VIEW "love_rank_funnel_daily_v" AS
SELECT
  date_trunc('day', s."executed_at")::date AS "day",
  CASE WHEN i."rank" <= 4 THEN i."rank"::text ELSE '5+' END AS "rank_bucket",
  count(*)::int AS "returned",
  count(*) FILTER (WHERE f."rendered")::int AS "rendered",
  count(*) FILTER (WHERE f."seen")::int AS "seen",
  count(*) FILTER (WHERE f."profile_open")::int AS "profile_opened",
  count(*) FILTER (WHERE f."accepted")::int AS "accepted",
  count(*) FILTER (WHERE f."request_sent")::int AS "requests_sent",
  count(*) FILTER (WHERE f."matched")::int AS "matched",
  count(*) FILTER (WHERE f."passed")::int AS "passed",
  count(*) FILTER (WHERE f."deferred")::int AS "deferred"
FROM "matching_snapshot_items" i
JOIN "matching_snapshots" s ON s."id" = i."snapshot_id" AND s."status" = 'executed'
LEFT JOIN LATERAL (
  SELECT
    bool_or(e."event" = 'ui_rendered') AS "rendered",
    bool_or(e."event" = 'seen') AS "seen",
    bool_or(e."event" = 'profile_open') AS "profile_open",
    bool_or(e."event" = 'accept') AS "accepted",
    bool_or(e."event" = 'request_sent') AS "request_sent",
    bool_or(e."event" = 'matched') AS "matched",
    bool_or(e."event" = 'pass') AS "passed",
    bool_or(e."event" = 'defer') AS "deferred"
  FROM "matching_feedback_events" e
  WHERE e."snapshot_id" = i."snapshot_id" AND e."candidate_id" = i."candidate_id"
) f ON true
GROUP BY 1, 2;
