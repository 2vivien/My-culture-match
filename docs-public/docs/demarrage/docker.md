---
title: Docker Compose
description: Stack locale complète et profils Docker Compose.
sidebar_position: 4
---

# Docker Compose

Le fichier `docker-compose.yml` à la racine définit la stack locale du projet My Culture Match.

## Démarrer l'infrastructure seule (mode par défaut)

```bash
docker compose up -d
```

Services inclus : Postgres 16, Redis 7 (mode appendonly), Meilisearch v1.11, MinIO, Mailpit. Leurs healthchecks sont définis dans le compose (`pg_isready`, `redis-cli ping`, `/health` Meilisearch, etc.).

## Démarrer l'application conteneurisée (profil app)

```bash
docker compose --profile app up -d
```

Le profil `app` ajoute les services `backend` (port 3000, healthcheck `/health/live`) et `web` (port 5173). Les volumes `node_modules` sont nommés pour éviter d'écraser les dépendances hôte.

## Variables injectées au profil app

Le service backend reçoit notamment `DATABASE_URL`, `REDIS_URL`, `MEILISEARCH_HOST`, `MINIO_ENDPOINT`, `SMTP_HOST`/`SMTP_PORT`, `PORT`, `API_URL` et `FRONTEND_URL`. Le service web reçoit `VITE_USE_MOCK=false`, `VITE_API_URL` et `VITE_MEDIA_URL`.

:::warning Identifiants de développement
Les identifiants par défaut du compose racine (par exemple l'utilisateur Postgres `mcm`) sont réservés au développement local. En production, le backend refuse au démarrage les identifiants MinIO/Meilisearch de développement (`minioadmin`, `masterKey`) : voir `backend/src/config/env.ts`, fonction de validation `superRefine`.
:::

## Commandes utiles

```bash
docker compose ps
docker compose logs -f backend
docker compose down
docker compose down -v   # supprime aussi les volumes (données locales)
```

## Stack de production

En production, le dépôt prévoit `backend/docker-compose.prod.yml`. Notez la limite connue : l'image MinIO référencée par ce fichier n'est plus publiée selon l'audit du dépôt ; le test de fumée CI utilise un serveur S3 de test (`adobe/s3mock`). Choisissez un stockage objet de remplacement avant de reconstruire une pile de production depuis zéro. Voir [production](../deploiement/production.md).
