---
title: Vue d'ensemble
description: Cartographie du monorepo backend, web et infrastructure.
sidebar_position: 1
---

# Vue d'ensemble

My Culture Match est un monorepo sans workspace npm unique. Chaque sous-projet possède son propre `package.json`.

| Élément | Rôle | Technologies |
|---|---|---|
| `backend/` | API REST + temps réel + workers | Hono 4, TypeScript strict, Drizzle/PostgreSQL 16, Redis/BullMQ, Meilisearch, MinIO, socket.io |
| `myculturematch-web/` | Application web | Vite 6, React 19, Tailwind 4, TanStack Query, Zustand, MapLibre |
| `docs/` et `backend/docs/` | Spécifications et audits internes (français) | Source de vérité des specs, pas le site public |
| `docs-public/` | Ce site Docusaurus | Documentation publique autonome |
| Infrastructure | Stack locale et CI | Docker Compose, GitHub Actions, GHCR |

## Flux principal

```
Navigateur (myculturematch-web, port 5173)
  > proxy Vite /api et /health vers http://localhost:3000
  > REST /api/* (Hono, backend/src/app.ts)
  > services métier (backend/src/modules/*/ *.service.ts)
  > PostgreSQL via Drizzle, Redis (cache, compteurs, timelines), Meilisearch, MinIO
  > workers BullMQ (fanout, indexation, médias, e-mails, modération) démarrés dans backend/src/index.ts
  > socket.io temps réel sur le même serveur HTTP (adaptateur Redis)
```

## Organisation backend par domaine

Les modules vivent dans `backend/src/modules/<domaine>/` avec une convention récurrente : `*.routes.ts` (Hono + validation Zod), `*.schemas.ts`, `*.service.ts`, `*.queue.ts` lorsque le domaine traite des tâches de fond.

Domaines présents (vérifiés dans le dépôt) : admin, agent, analytics, audit, auth, consent, culture-cards, culture-engine, email, events, explore, feed, follows, geo, health, location, love, media, messages, moderation, notifications, onboarding, places, posts (dont polls), recommendation, relationship-memory, reports, safety, search, settings, stories, temporal-messages, translation, tribes, uploads, users, workers (crons).

L'infrastructure technique est dans `backend/src/infrastructure/` : `database` (schéma Drizzle unique), `redis`, `meilisearch`, `minio`, `websocket`, `monitoring` (Sentry, Prometheus), `ai`.

## Organisation frontend

- `src/services/*.ts` : appels REST, un fichier par domaine, base dans `api.ts`, jeton dans `auth.token.ts`.
- `src/hooks/use*.ts` : React Query par-dessus les services.
- `src/stores/` : état global Zustand (`useAppStore`, `useUIStore`).
- `src/lib/router.ts` : mini-routeur History API (pas de react-router). Nouvelle vue = nouvel onglet dans `TAB_SEGMENTS` + rendu dans `App.tsx`.

## Points d'entrée

- Backend : `backend/src/index.ts` (démarrage complet), `backend/src/app.ts` (`createApp()`, montage des routes).
- Web : `myculturematch-web/src/main.tsx`, `src/App.tsx`, `src/lib/router.ts`.
