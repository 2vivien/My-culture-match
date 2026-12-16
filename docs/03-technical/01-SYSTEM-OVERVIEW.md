# Vue d'ensemble du système

## Objectif

Décrire l'architecture réellement observée dans le dépôt : composants, frontières, et pourquoi chaque pièce existe.

## Forme générale (CONFIRMÉ)

Monorepo **sans workspace npm** : deux sous-projets indépendants, chacun avec son `package.json` et ses `node_modules`.

```
┌──────────────────────────────┐       HTTP /api       ┌──────────────────────────────┐
│  myculturematch-web          │ ────────────────────▶ │  backend (Hono, Node)        │
│  Vite + React 19 + Tailwind 4│                       │  REST + Socket.IO (même      │
│  SPA, routeur History maison │ ◀──────────────────── │  serveur HTTP, adapter Redis)│
└──────────────────────────────┘   temps réel (socket) └──────────────┬───────────────┘
                                                                      │
        ┌──────────────────┬──────────────────┬─────────────────────┼──────────────────┐
        ▼                  ▼                  ▼                     ▼                  ▼
   PostgreSQL          Redis               Meilisearch           MinIO (S3)      Workers BullMQ
   (Drizzle ORM)   sessions/cache/        index posts        médias (URLs     email, modération,
                   feed ZSET/queues/      + recherche        présignées)      médias, culture,
                   présence                                + files DLQ        fanout, index…
```

Le backend démarre **un seul processus** qui initialise l'observabilité, le bucket MinIO, **tous les workers**, le serveur Hono et Socket.IO (`backend/src/index.ts`) — un nouveau worker/queue doit y être enregistré (démarrage + arrêt propre pour les métriques).

## Pourquoi cette forme

- **Monorepo sans workspace** : simplicité d'outillage (chaque sous-projet se construit seul) au prix d'installations séparées.
- **Monoprocessus backend** : un seul déploiement à opérer ; la charge asynchrone est absorbée par BullMQ/Redis plutôt que par des services séparés.
- **Redis partout où il faut de l'éphémère ou du rapide** : sessions, présence (2 min), compteurs de fil flushés vers PostgreSQL, files de tâches, adapter Socket.IO multi-instance.
- **Séparation source de vérité / dérivés** : PostgreSQL fait foi ; Meilisearch (recherche), les ZSET de fil et les vecteurs sont des dérivés reconstruisibles (avec les délais inhérents).

## Frontend en une phrase

SPA React servie par Vite, routeur History maison synchronisé avec les stores Zustand, appels REST par domaine dans `services/`, surcouche React Query dans `hooks/`, temps réel par `socket.io-client`. Détail : `02-FRONTEND-ARCHITECTURE.md`.

## Limites connues (documentées dans le dépôt)

- Les migrations Drizzle récentes sont écrites à la main : les snapshots `meta/` s'arrêtent à `0010` alors que les `.sql` vont jusqu'à `0019` — `drizzle-kit generate` part d'un état obsolète et le SQL généré doit être vérifié avant application (piège documenté dans `CLAUDE.md`).
- Le frontend peut tourner en mode mock (`VITE_USE_MOCK`) : en dev, l'absence d'API ne prouve pas le comportement réel.
