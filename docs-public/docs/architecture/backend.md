---
title: Backend
description: Processus unique, modules, middlewares et démarrage.
sidebar_position: 2
---

# Backend

## Processus unique

`backend/src/index.ts` démarre tout dans un seul processus Node :

1. Initialisation Sentry (si `SENTRY_DSN` est configuré) et métriques Node Prometheus.
2. Initialisation du bucket MinIO (`ensureBucket`, tolérante en cas d'échec hors-ligne).
3. Démarrage des workers BullMQ (e-mails, compteurs, modération, culture-engine batch et embeddings, média, suppression de compte, recherche, fanout feed, qualité communauté) et des crons.
4. Serveur Hono sur `env.PORT` (défaut 3000).
5. socket.io sur le même serveur HTTP, avec adaptateur Redis pour le multi-instance.

Un nouveau worker ou une nouvelle queue doit être enregistré ici : démarrage, fermeture dans le handler `shutdown` (SIGINT/SIGTERM), et ajout à la liste des queues échantillonnées pour Prometheus.

## Application Hono

`createApp()` dans `backend/src/app.ts` :

- Middlewares globaux : `requestId`, CORS, logger HTTP (Pino), métriques Prometheus.
- `GET /metrics` : exposé seulement avec le jeton `METRICS_TOKEN` en production (en-têtes `Authorization: Bearer` ou `X-Metrics-Token`), sinon refusé en production.
- Montage des routes sous le préfixe `/api` (sauf `/health` et `/metrics`). Plusieurs modules sont montés sur `/api` nu : leurs chemins réels sont dans chaque `*.routes.ts`.
- Lectures publiques des posts montées avant le module protégé, pour servir le détail et les commentaires publics.
- `FEATURE_EXPLORE_V2` choisit entre `exploreV2Routes` et `exploreRoutes` au démarrage.

## Erreurs

Toutes les erreurs sont formatées en JSON `{ error: { code, message, details? } }` par `backend/src/middleware/error-handler.ts`. Les routes introuvables renvoient `404` avec `code: "NOT_FOUND"`. Voir [erreurs API](../api/erreurs.md).

## Authentification maison

Le module `auth/` implémente l'authentification sans Better Auth malgré le nom des variables `BETTER_AUTH_*` conservées dans la configuration : OTP par e-mail, OAuth Google et Apple, sessions Redis avec JWT `jose`, 2FA TOTP, RBAC (utilisateur, modérateur, admin). Helpers : `auth/require-auth.ts`, `auth/require-admin.ts`, `auth/optional-auth.ts`.

## Validation

Les entrées REST sont validées par Zod via `@hono/zod-validator` dans chaque fichier de routes. La pagination des listes importantes utilise un curseur (feed, commentaires, messages) ou une limite explicite.
