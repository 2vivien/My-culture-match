---
title: Environnement backend
description: Variables validées par Zod au démarrage, valeurs locales et production.
sidebar_position: 1
---

# Environnement backend

Le backend charge `.env` à la racine du monorepo puis `backend/.env` (prioritaire) et valide le tout avec Zod dans `backend/src/config/env.ts`. Toute variable obligatoire manquante arrête le processus avec la liste des erreurs (fail fast).

Modèle complet : `backend/.env.example`.

## Variables d'application

| Variable | Défaut | Description |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` ou `production` |
| `PORT` | `3000` | Port HTTP du backend |
| `API_URL` | `http://localhost:3000` | URL publique de l'API |
| `FRONTEND_URL` | `http://localhost:5173` | URL du web (CORS, liens) |
| `LOG_LEVEL` | `info` | Niveau Pino : fatal à silent |
| `TRUSTED_PROXIES` | vide | IP/CIDR séparés par des virgules autorisés à fournir `X-Forwarded-For` pour la géolocalisation |

## Base de données et Redis

| Variable | Défaut ou règle | Description |
|---|---|---|
| `DATABASE_URL` | obligatoire | Chaîne Postgres (Neon en prod, Docker en local) |
| `DATABASE_POOL_SIZE` | `20` | Taille du pool |
| `REDIS_URL` | obligatoire | Chaîne Redis |
| `REDIS_POOL_SIZE` | `10` | Taille du pool |

## Authentification

| Variable | Règle | Description |
|---|---|---|
| `BETTER_AUTH_SECRET` | 32 caractères minimum, obligatoire | Secret de session (nom historique, auth maison) |
| `BETTER_AUTH_URL` | `http://localhost:3000` | URL de base d'auth |
| `LOCATION_JITTER_SECRET` | optionnel, 32 caractères min. | Secret HMAC du floutage de positions ; à défaut, le secret d'auth est réutilisé |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | vides acceptés | OAuth Google (désactivé si vide) |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET` | vides acceptés | OAuth Apple (désactivé si vide) |

## E-mail

| Variable | Défaut | Description |
|---|---|---|
| `BREVO_API_KEY` | obligatoire | Clé API Brevo (envois réels) |
| `BREVO_SENDER_EMAIL` | `noreply@myculturematch.com` | Expéditeur |
| `BREVO_SENDER_NAME` | `My Culture Match` | Nom d'expéditeur |
| `EMAIL_TRANSPORT` | `brevo` | `brevo` ou `local` (outbox fichier, E2E/CI) |
| `EMAIL_OUTBOX_PATH` | `.e2e-mail-outbox.jsonl` | Fichier outbox en transport local |
| `SMTP_HOST`, `SMTP_PORT` | `localhost`, `1025` | SMTP local Mailpit en dev |

:::warning En développement local
En local, Mailpit écoute sur `localhost:1025` et l'interface web sur `8025` : les OTP y sont visibles sans envoi réel. Pour les E2E et la CI, utilisez `EMAIL_TRANSPORT=local`.
:::

## Stockage, recherche, monitoring

| Variable | Défaut | Description |
|---|---|---|
| `MINIO_ENDPOINT`, `MINIO_PORT` | `localhost`, `9000` | Hôte et port MinIO |
| `MINIO_USE_SSL` | `false` | TLS vers MinIO |
| `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` | `minioadmin` | Identifiants (interdits en production) |
| `MINIO_BUCKET_NAME` | `mcm-media` | Bucket médias |
| `MEDIA_PUBLIC_URL` | vide | URL publique/CDN des médias |
| `MEILISEARCH_HOST` | `http://localhost:7700` | URL Meilisearch |
| `MEILISEARCH_API_KEY` | `masterKey` | Clé (interdite en production) |
| `ARCJET_KEY` | vide | Protection anti-bot optionnelle |
| `SENTRY_DSN` | vide | Monitoring d'erreurs si défini |
| `BETTER_STACK_SOURCE_TOKEN` | vide | Ingestion de logs Better Stack |
| `METRICS_TOKEN` | vide | Jeton exigé pour `GET /metrics` en production |

## Culture-engine et Love

| Variable | Défaut | Description |
|---|---|---|
| `CULTURE_ENGINE_BATCH_ENABLED` | `true` | Batch nocturne des vecteurs |
| `CULTURE_ENGINE_VERSION` | `v1` | Version du moteur culturel |
| `LOVE_DAILY_SEARCH_LIMIT` | `3` | Recherches sur fenêtre glissante (`0` = illimité) |
| `LOVE_SEARCH_WINDOW_DAYS` | `7` | Fenêtre glissante en jours |
| `LOVE_DAILY_REQUEST_LIMIT` | `30` | Requêtes structurées par jour UTC |
| `LOVE_CONVERSATION_LLM_LIMIT` | `12` | Appels d'analyse conversationnelle par jour UTC |
| `LOVE_RANKER_V2` | `on` | Moteur réciproque V2 ; `off` = legacy |
| `LOVE_SWIPE_REQUIRES_SNAPSHOT` | `log` | `log` ou `enforce` (410) pour l'ancien swipe |
| `LOVE_DATASET_SECRET` | absent | Secret du jeu de données Love (16 caractères min., export manuel) |

:::warning Production
En `NODE_ENV=production`, le schéma refuse les identifiants MinIO (`minioadmin`) et la clé Meilisearch par défaut (`masterKey`) : le démarrage échoue tant qu'ils ne sont pas remplacés par de vrais secrets.
:::
