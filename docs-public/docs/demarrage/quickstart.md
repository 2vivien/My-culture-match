---
title: Démarrage rapide
description: Lancer My Culture Match en local, vérification incluse.
sidebar_position: 1
---

# Démarrage rapide

Ce guide lance l'infrastructure, le backend et le web en local, puis vérifie que tout répond.

## Prérequis

- Node.js 20 ou supérieur (22 recommandé, valeur utilisée en CI)
- npm
- Docker et Docker Compose (pour Postgres, Redis, Meilisearch, MinIO, Mailpit)
- Git

## Étapes

### 1. Récupérer le dépôt et installer les dépendances

Le dépôt n'utilise pas de workspace npm unique : chaque sous-projet a son propre `package.json`.

```bash
npm install
npm install --prefix backend
npm install --prefix myculturematch-web
```

### 2. Configurer le backend

Copiez le modèle d'environnement, puis ajustez les valeurs locales :

```bash
cp backend/.env.example backend/.env
```

Le backend valide sa configuration au démarrage avec Zod (`backend/src/config/env.ts`) et s'arrête immédiatement si une variable obligatoire est absente (fail fast). Voir la page [environnement backend](../configuration/environnement-backend.md).

:::warning Variables obligatoires au démarrage
`DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET` (32 caractères minimum) et `BREVO_API_KEY` sont exigées par le schéma Zod. En développement local, définissez une clé Brevo factice ou activez le transport d'e-mails local selon votre environnement, et utilisez les valeurs du fichier `.env.example` pour Postgres, Redis, MinIO et Meilisearch.
:::

### 3. Démarrer l'infrastructure

```bash
docker compose up -d
```

Services démarrés par défaut : PostgreSQL 16 sur `5432`, Redis 7 sur `6379`, Meilisearch sur `7700`, MinIO sur `9000`/`9001`, Mailpit sur `1025` (SMTP) et `8025` (interface web).

### 4. Appliquer les migrations

```bash
npm run migrate --prefix backend
```

:::warning Migrations lues à la main
Le dossier `backend/drizzle/` contient des fichiers SQL jusqu'à `0062_close_friends.sql` référencés dans `meta/_journal.json`, mais les snapshots `meta/` ne couvrent pas toutes les migrations récentes. Ne lancez pas `migrate:generate` sans relire le SQL généré. Voir [migrations](../donnees/migrations.md).
:::

### 5. Lancer le backend et le web

À la racine du dépôt :

```bash
npm run dev
```

Cette commande lance le backend (`tsx watch src/index.ts`, port `3000`) et le web (Vite, port `5173`) en parallèle via `concurrently`.

Variantes utiles :

```bash
npm run dev:backend   # backend seul
npm run dev:web       # web seul
npm run dev:full      # docker compose up -d + backend + web
```

## Vérifier que tout fonctionne

```bash
curl http://localhost:3000/health/live
curl http://localhost:3000/health/ready
```

- `/health/live` répond lorsque le processus tourne.
- `/health/ready` vérifie Postgres, Redis, Meilisearch et MinIO (200 si tout est `ok`, 503 sinon).

Puis ouvrez http://localhost:5173 dans le navigateur. Le web proxifie `/api` et `/health` vers `http://localhost:3000` en développement (voir `myculturematch-web/vite.config.ts`).

## Arrêter la stack

```bash
docker compose down
```

## Étape suivante

- Comprendre l'organisation du code : [vue d'ensemble architecture](../architecture/vue-ensemble.md).
- Explorer les routes : [API REST](../api/rest.md).
