---
title: Observabilité
description: Sentry, Prometheus, logs Pino et Better Stack.
sidebar_position: 3
---

# Observabilité

## Erreurs : Sentry

Si `SENTRY_DSN` est défini, `initSentry()` initialise le SDK au démarrage et le handler d'erreurs global capture les exceptions non gérées avec contexte (`requestId`, `userId`). Sans DSN, aucune capture externe n'est effectuée et les erreurs restent dans les logs Pino.

## Métriques : Prometheus

- Métriques Node (GC, boucle d'événements, mémoire) via `startNodeMetrics`.
- Métriques HTTP via le middleware `metricsMiddleware`.
- Profondeur des queues BullMQ via `startQueueMetricsSampler`.
- Endpoint `GET /metrics` au format Prometheus. En production, `METRICS_TOKEN` est exigé (en-tête `Authorization: Bearer` ou `X-Metrics-Token`) ; sans jeton configuré, l'endpoint est refusé en production.

## Logs : Pino et Better Stack

Les logs structurés (Pino, prétty en développement) incluent `requestId`/`correlationId` par requête. `BETTER_STACK_SOURCE_TOKEN`, si défini, alimente l'ingestion Better Stack (agrégation, uptime).

## Santé

- `GET /health/live` : le processus tourne.
- `GET /health/ready` : Postgres, Redis, Meilisearch et MinIO répondent (200 ou 503 `degraded`).
- `GET /health` : contrôle rapide Postgres seul.

Ces sondes sont celles utilisées par les healthchecks Docker Compose (backend) et par l'orchestration de production.
