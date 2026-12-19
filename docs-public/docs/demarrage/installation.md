---
title: Installation
description: Installer les dépendances du backend et du web, sans workspace unique.
sidebar_position: 3
---

# Installation

## Vue d'ensemble

Le dépôt est un monorepo sans workspace npm : la racine, `backend/` et `myculturematch-web/` ont chacun leur `package.json` et leur `node_modules`.

```bash
# Racine (scripts d'orchestration, concurrently)
npm install

# Backend
npm install --prefix backend

# Web
npm install --prefix myculturematch-web
```

Ou, en une commande depuis la racine :

```bash
npm run install:all
```

## Backend

Dépendances principales (voir `backend/package.json`) : Hono, Drizzle ORM, `postgres`, `ioredis`, BullMQ, socket.io, MinIO, Meilisearch, Sharp, Zod, Pino, Sentry.

Scripts utiles :

```bash
npm run dev --prefix backend          # tsx watch src/index.ts (port 3000)
npm run typecheck --prefix backend    # tsc --noEmit
npm run lint --prefix backend         # eslint src
npm run build --prefix backend        # scripts/build.mjs vers dist/
npm run migrate --prefix backend      # drizzle-kit migrate
```

## Web

Dépendances principales (voir `myculturematch-web/package.json`) : React 19, Vite 6, Tailwind CSS 4, TanStack Query, Zustand, socket.io-client, MapLibre GL, Playwright (E2E).

```bash
npm run dev --prefix myculturematch-web      # Vite, port 5173
npm run lint --prefix myculturematch-web     # tsc --noEmit
npm run build --prefix myculturematch-web    # vite build
npm run test:e2e --prefix myculturematch-web # Playwright
```

:::warning Alias web
Dans le web, l'alias `@` pointe vers la racine du projet web, pas vers `src/` (voir `vite.config.ts`). Écrivez par exemple `@/src/services/api` ou configurez en conséquence.
:::

## Configuration avant le premier lancement

1. Copiez `backend/.env.example` vers `backend/.env` et renseignez les valeurs locales.
2. Démarrez l'infrastructure (`docker compose up -d`).
3. Appliquez les migrations (`npm run migrate --prefix backend`), en relisant l'avertissement de la page [migrations](../donnees/migrations.md).
4. Lancez `npm run dev` à la racine.

Le frontend tourne en mode simulé lorsque `VITE_USE_MOCK` est différent de `false` ; en local complet, définissez `VITE_USE_MOCK=false` (voir [environnement web](../configuration/environnement-web.md)).
