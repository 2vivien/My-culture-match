# Présentation technique

## Vue d'ensemble

Monorepo sans workspace npm : `backend/` (Hono + Socket.IO + workers BullMQ, TypeScript ESM) et `myculturematch-web/` (Vite + React 19 + Tailwind 4), plus `docs/` comme source de vérité des spécifications. Un seul processus backend démarre API, temps réel et tous les workers.

## Frontend

- SPA sans react-router : routeur History maison synchronisé avec les stores Zustand, URLs réelles y compris publiques (`/confidentialite`, `/conditions`, `/regles`).
- Données serveur via React Query sur une couche de services REST par domaine ; temps réel Socket.IO en invalidation de cache, REST fait foi.
- Documents juridiques en Markdown versionné rendu par `react-markdown` (sûr : aucun HTML injecté).

## Backend

36 modules par domaine (`*.routes/schemas/service/queue`), validation Zod systématique, erreurs uniformes. Files vérifiées : `email`, `moderation.scan` (+DLQ), `culture-engine.batch/embedding`, `media.process`, `search.index`, `feed.fanout`, `community.quality`. Auth maison (OTP, OAuth, sessions Redis, JWT `jose`).

## Données

PostgreSQL (Drizzle, schéma unique) fait foi ; Redis porte sessions, présence (2 min), fanout du fil (ZSET + flush des compteurs), files et adapter Socket.IO ; Meilisearch indexe les publications ; MinIO stocke les médias via URLs présignées.

## Flux critiques vérifiés

Publication → fanout + indexation + scan modération (asynchrones) ; message → BD + broadcast + mémoire relationnelle ; Love → admissibilité 18+ et consentements côté serveur ; export plafonné (10 000/liste) ; suppression → transaction BD, purges « au mieux », médias en file avec réessais, transfert de Tribus.

## IA

Mémoire relationnelle (phases, thèmes, vecteurs) bornée par conversation ; embeddings **locaux par défaut** (`hash-96`), fournisseur externe uniquement si variables d'environnement définies — activation prod non démontrée.

## Qualité et exploitation

CI factorisée (services éphémères, couverture backend 80 %, E2E sur build), déploiement GHCR manuel pour la prod. Dettes connues : 10 erreurs `tsc` préexistantes, migrations manuscrites au-delà des snapshots, sauvegardes et astreinte non formalisées.

## Limites de cette présentation

Elle décrit le code du dépôt à un instant T (branche `feat/messaging-reliability-realtime`) ; les activations de prestataires en production et les procédures d'exploitation restent à confirmer par la configuration réelle.
