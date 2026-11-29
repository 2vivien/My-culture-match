# Production readiness, tests & observabilité (issue 10)

> Statut : fondations implémentées ; à compléter par des tests E2E/load et un pentest.

## Tests

- Unitaires : `backend/tests/unit/` (Vitest), couverture seuil statements 80.
- Intégration : `backend/tests/integration/` (Postgres/Redis/Meili/S3 mock), matrice d'accès tribus, position, consentement, export/suppression.
- E2E web : `myculturematch-web/e2e/` (Playwright, backend réel).
- WebSocket/chat : tests d'intégration messages.
- Matching : tests culture-engine.
- Permissions & privacy : tribe-access-matrix, people-nearby-matrix, location-review.
- Load : `backend/tests/load/feed.k6.ts`.

## Monitoring & alerting

- Pino (logs), Sentry (erreurs), Prometheus (/metrics), Better Stack (logs).
- Dashboard Grafana provisionné : `backend/grafana/dashboards/mcm-backend.json`.
- Health checks : `/health`, `/health/live`, `/health/ready`.
- Observabilité : `backend/docs/observability/monitoring.md`.

## Références

- `backend/docs/operations/deploy.md`
- `backend/docs/observability/monitoring.md`
- `.github/workflows/ci.yml`, `web-ci.yml`
