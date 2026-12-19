---
title: API REST
description: Préfixe /api, conventions, pagination et domaines de routes.
sidebar_position: 1
---

# API REST

## Base

- Préfixe : `/api` (monté dans `backend/src/app.ts` via `createApp()`).
- Hors préfixe : `GET /health`, `GET /health/live`, `GET /health/ready`, `GET /metrics`.
- Format d'erreur : `{ error: { code, message, details? } }`. Voir [erreurs](./erreurs.md).
- Authentification : en-tête `Authorization: Bearer <jeton>` pour les routes protégées. Voir [authentification](./auth.md).

## Conventions

- Méthodes REST standard (`GET`, `POST`, `PATCH`, `PUT`, `DELETE`).
- Corps JSON validés par Zod (`@hono/zod-validator`), requêtes paginées avec curseur ou limite.
- Codes de statut : `200` lecture/mutation réussie, `201` création, `400` validation, `401` non authentifié, `403` interdit, `404` introuvable, `410` endpoint retiré (Love swipe en mode `enforce`), `429` rate limiting, `500` erreur interne.

## Domaines de routes (vérifiés dans app.ts)

| Préfixe monté | Module | Contenu principal |
|---|---|---|
| `/api/auth` | auth | OTP, OAuth Google/Apple, session, logout, 2FA verify |
| `/api/onboarding` | onboarding | Profil complet post-inscription |
| `/api/users` | users | Profil, localisation déclarée, export, suppression, karma, follow/unfollow |
| `/api/settings` | settings | Préférences, 2FA TOTP, changement d'e-mail |
| `/api/uploads` | uploads | Demande et complétion d'upload présigné, statut |
| `/api/posts` | posts (public puis protégé) | CRUD posts, likes, commentaires, votes, sondages, partages, enregistrements |
| `/api/tribes` | tribes | Communautés, membres, règles, modérateurs, flairs, sanctions |
| `/api/tribu` | tribes | Upvotes de posts de tribu |
| `/api` (nu) | feed | `GET /api/feed` |
| `/api` (nu) | geo | Pays, régions, villes |
| `/api` (nu) | search | Recherche globale Meilisearch |
| `/api` (nu) | messages, messagesV2 | Conversations, messages, réactions, épingles, typing, temporal-messages |
| `/api` (nu) | follows | Demandes, statuts, suggestions, privacy, blocage |
| `/api` (nu) | location | Réglages, audience, nearby, check-ins, notes, close-friends, heartbeat |
| `/api` (nu) | map share | Liens de partage de carte (création privée, lecture publique) |
| `/api` (nu) | consent | Réglages de consentement |
| `/api` (nu) | safety | Blocage, mutation, signalement, historique, appels |
| `/api` (nu) | love | Profil Love, candidats, snapshots, demandes, quotas |
| `/api` (nu) | agent | Assistant privé, transcriptions, synthèse vocale, signaux |
| `/api` (nu) | notifications | Liste, non-lus, lecture, accept/decline |
| `/api` (nu) | stories | Stories de profil |
| `/api` (nu) | reports | Signalements génériques |
| `/api` (nu) | explore / exploreV2 | Explorer (selon `FEATURE_EXPLORE_V2`) |
| `/api` (nu) | community-feedback | Feedback explicite sur les tribus de l'Explorer |
| `/api` (nu) | product-events | Événements analytics |
| `/api` (nu) | relationship-memory | Timeline, récapitulations, capsules, boîte à souvenirs |
| `/api/culture-cards` | culture-cards | Cartes culturelles |
| `/api/translation` | translation | Traduction à la demande |
| `/api/places` | places | Lieux culturels |
| `/api/admin/places` | places | Modération des lieux proposés |
| `/api/events` | events | Événements et RSVP |
| `/api/admin` | admin | Utilisateurs, bannissement, signalements, appels, statistiques |

Les chemins réels de chaque module sont dans ses fichiers `*.routes.ts`. Le web est la référence d'appel : chaque service `src/services/*.ts` correspond à un domaine de routes.

## Exemple d'appel

```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/users/me
curl "http://localhost:3000/api/feed?mode=following&limit=20"
curl "http://localhost:3000/api/search?q=culture&type=tribes"
```

:::warning Pagination
N'utilisez pas de limites arbitraires côté client sur les listes chronologiques (feed, commentaires, messages) : suivez le `nextCursor` renvoyé par le serveur jusqu'à épuisement.
:::

## Santé et métriques

- `GET /health/live` : liveness (processus en vie).
- `GET /health/ready` : readiness (Postgres, Redis, Meilisearch, MinIO).
- `GET /metrics` : format Prometheus. En production, un jeton `METRICS_TOKEN` est exigé (`Authorization: Bearer` ou `X-Metrics-Token`) ; sans jeton configuré en production, l'endpoint est refusé.
