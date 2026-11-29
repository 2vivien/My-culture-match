# Observabilité, métriques produit & SLO (issue 25)

> Statut : fondations techniques implémentées ; métriques produit à compléter.

## Technique (implémenté)

- Error rate : Sentry.
- Latency p50/p95/p99 : Prometheus (`http_request_duration_seconds`).
- DB latency : à instrumenter (roadmap).
- WebSocket connection health : à instrumenter.
- Worker queue depth : `queue_depth` (prom-client).
- Failed jobs : logs BullMQ + Sentry.
- Search latency : à instrumenter.
- Media upload failures : logs.
- Availability : `/health`, `/health/ready`.

## Produit (à implémenter)

- Activation, match quality, connection acceptance, first message, conversation depth, D1/D7/D30.
- Dashboard produit (Grafana) à créer.

## Références

- `backend/docs/observability/monitoring.md`
- `backend/grafana/dashboards/mcm-backend.json`
