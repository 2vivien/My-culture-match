---
title: Frontend web
description: Vite, React 19, routage History API, services REST et état.
sidebar_position: 3
---

# Frontend web

## Stack

Vite 6 + React 19 + TypeScript, Tailwind CSS 4 (`@tailwindcss/vite`), TanStack Query 5 pour le cache serveur, Zustand 5 pour l'état global, socket.io-client pour le temps réel, MapLibre GL pour les cartes, Playwright pour les E2E (voir `myculturematch-web/package.json`).

## Structure

- `src/services/*.ts` : couche d'appel REST, un fichier par domaine (feed, love, messages, tribus, follows, notifications, recherche, stories, settings, users, etc.), socle commun `api.ts` et jeton dans `auth.token.ts`.
- `src/hooks/use*.ts` : hooks React Query au-dessus des services.
- `src/stores/` : `useAppStore` et `useUIStore` (Zustand).
- `src/pages/` : écrans autonomes (Auth, Onboarding, Search, Notifications, Settings, Admin, About, Follows, LoveRequests, ShareLink, FlagWar, ManageCommunities).
- `src/components/` : composants réutilisables découpés par responsabilité.

## Routage sans react-router

Le web n'utilise pas `react-router`. Un mini-routeur History API dans `src/lib/router.ts` synchronise l'URL avec les stores :

- Segments : `/explore`, `/search`, `/love`, `/love/requests`, `/maps`, `/community/:id`, `/profil/:id`, `/messages`, `/post/:id`, `/settings`, `/notifications`, `/follows`, `/about`, `/admin`, etc. (`TAB_SEGMENTS`).
- La page publique de partage `/partage/:token` est autonome : elle ne doit jamais écrire dans les stores.
- Pour ajouter une vue : ajouter l'onglet dans `TAB_SEGMENTS` puis le rendu dans `App.tsx`, et aligner le service front avec la route backend.

## Proxy de développement et mock

En développement, Vite proxifie `/api` et `/health` vers `http://localhost:3000` (`vite.config.ts`). Seules les variables préfixées `VITE_` sont exposées au navigateur (`envPrefix`), et les clés d'IA restent côté backend, jamais dans le bundle.

Le front tourne en mode simulé lorsque `VITE_USE_MOCK` est différent de `false`. En local complet contre le backend réel, définissez `VITE_USE_MOCK=false`.

## Accessibilité d'usage

Aucun texte du site ne doit être bloqué à la sélection (`select-none` interdit sur les libellés et contenus textuels, selon `CLAUDE.md` du dépôt). Les décorations (avatars, icônes) peuvent rester non sélectionnables.
