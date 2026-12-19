---
title: Environnement web
description: Variables VITE_, proxy Vite et mode simulé.
sidebar_position: 2
---

# Environnement web

## Principe

Le web partage les variables situées à la racine du monorepo (`envDir` dans `myculturematch-web/vite.config.ts`). Seules les variables préfixées `VITE_` sont exposées au navigateur (`envPrefix: ['VITE_']`). Les clés d'IA restent côté backend et ne doivent jamais apparaître dans le bundle web.

## Variables principales

| Variable | Exemple local | Effet |
|---|---|---|
| `VITE_USE_MOCK` | `false` | Mode simulé si différent de `false` ; `false` = backend réel |
| `VITE_API_URL` | `http://localhost:3000` | URL du backend hors proxy (Docker profil app) |
| `VITE_MEDIA_URL` | `http://localhost:9000/mcm-media` | URL publique des médias MinIO |
| `VITE_DOCS_URL` | `/docs/` | URL de la documentation publique (bouton « Documentation » du header web), servie sous le même domaine que l'app en production |

## Proxy en développement

Sans variable explicite, Vite proxifie `/api` et `/health` vers `http://localhost:3000` : le navigateur n'a pas besoin de CORS en local, et les appels restent relatifs (`/api/...`).

## URL publique de la documentation

En production, le site Docusaurus de cette documentation est servi sous `/docs/` du même domaine que l'app web, grâce à `baseUrl: '/docs/'`. Le bouton « Documentation » du header web pointe donc, par défaut, vers `/docs/`.

En développement, le site de documentation écoute par défaut sur `http://localhost:3100/docs/` (port 3100, pour éviter les ports 3000 du backend et 5173 du web). Définissez `VITE_DOCS_URL=http://localhost:3100/docs/` pour ouvrir la documentation locale depuis le web en dev.
