---
id: intro
title: Introduction
sidebar_position: 1
description: Présentation de My Culture Match et de cette documentation publique.
slug: /intro
---

# Introduction

My Culture Match est un réseau social interculturel. Il permet de publier des contenus autour des traditions, de rejoindre des tribus (communautés), de suivre d'autres personnes, de découvrir des correspondances via Love, et d'échanger par messagerie temps réel.

Cette documentation publique décrit le produit et son exploitation à partir du code réel du dépôt. Elle couvre le démarrage local, l'architecture, les fonctionnalités, l'API REST et le temps réel, la configuration, les données, les tâches de fond, le déploiement et le dépannage.

## Ce que vous trouverez ici

| Section | Contenu |
|---|---|
| Démarrage | Prérequis, installation, Docker Compose, vérification |
| Architecture | Backend Hono, frontend Vite/React, feed, temps réel |
| Produit | Profils, feed, posts, tribus, follows, Love, messagerie, recherche, lieux |
| API | REST `/api`, authentification, WebSocket, format d'erreur |
| Configuration | Variables d'environnement backend et web, drapeaux de fonctionnalités |
| Données et tâches | PostgreSQL/Drizzle, migrations, BullMQ, MinIO, Meilisearch |
| Déploiement | CI GitHub Actions, image GHCR, observabilité |
| Aide | Dépannage et questions fréquentes |

## Stack en bref

- **Backend** (`backend/`) : Hono 4 + TypeScript strict, Drizzle ORM + PostgreSQL 16, Redis 7 + BullMQ, Meilisearch, MinIO (stockage S3-compatible), socket.io avec adaptateur Redis.
- **Web** (`myculturematch-web/`) : Vite 6, React 19, Tailwind CSS 4, TanStack Query 5, Zustand 5, socket.io-client, MapLibre.
- **Infrastructure locale** : Docker Compose à la racine (Postgres, Redis, Meilisearch, MinIO, Mailpit).

:::warning Attention - périmètre documenté
Cette documentation décrit l'implémentation présente dans le dépôt au moment de l'audit : routes montées dans `backend/src/app.ts`, workers démarrés dans `backend/src/index.ts`, variables validées dans `backend/src/config/env.ts`. Les spécifications de conception présentes dans `docs/` (par exemple certains algorithmes décrits comme cibles) ne sont pas présentées ici comme des fonctionnalités livrées lorsqu'elles ne sont pas activées par défaut.
:::

## Comment lire cette documentation

- Si vous découvrez le projet, commencez par le [démarrage rapide](./demarrage/quickstart.md).
- Si vous intégrez l'API, lisez la [référence REST](./api/rest.md) puis l'[authentification](./api/auth.md).
- Si vous exploitez le service, lisez la [configuration](./configuration/environnement-backend.md), les [workers](./donnees/workers-queues.md) et le [CI/CD](./deploiement/ci-cd.md).

## Version

Les pages décrivent la version courante du dépôt (`current`). Le sélecteur de version dans la barre de navigation est présent pour les futures versions taguées. Lorsqu'une fonctionnalité est optionnelle ou désactivée par défaut (par exemple `FEATURE_FEED_V2`), la page l'indique explicitement.
