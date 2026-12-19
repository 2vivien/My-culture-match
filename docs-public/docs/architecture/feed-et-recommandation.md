---
title: Feed et recommandation
description: Fanout Redis, compteurs, culture-engine et drapeaux V2.
sidebar_position: 5
---

# Feed et recommandation

## Feed Following : fanout à la publication

Lorsqu'un auteur publie, le post est persisté en PostgreSQL, puis un job BullMQ `feed.fanout` pousse son identifiant dans la timeline Redis de chaque follower (`ZSET feed:{userId}`, score = horodatage). La lecture du feed devient un `ZREVRANGE` borné suivi d'une récupération groupée des posts.

Le worker est démarré dans `backend/src/index.ts` (`startFeedFanoutWorker`) et la queue `feed.fanout` fait partie de l'échantillonnage Prometheus.

## Compteurs like, commentaire, vue

Les compteurs sont incrémentés de façon atomique dans Redis, puis flushés vers PostgreSQL par le worker `counters.flush` (voir `feed/counters.queue.ts`, `feed/counters.ts`). Cela évite de brûler les écritures du primaire à chaque interaction.

## Culture-engine : vecteurs et batch nocturne

Le module `culture-engine/` maintient des vecteurs de profil et de post :

- `profile-vector.ts` + `profile-vector.batch.ts` : vecteurs utilisateurs.
- `embedding.ts` + `embedding.queue.ts` (queue `post.embedding`) : embeddings de posts pour le feed.
- `batch.queue.ts` (queue `culture-engine.batch`) : batch nocturne planifié au démarrage (`scheduleNightlyCultureBatch`), métriques de santé incluses.
- `scoring.ts`, `health.ts` : calcul de score et alertes de santé.

Variables associées : `CULTURE_ENGINE_BATCH_ENABLED` (défaut `true`), `CULTURE_ENGINE_VERSION` (défaut `v1`).

## Ranking et versions V2 (désactivées par défaut)

Plusieurs moteurs de recommandation existent derrière des drapeaux, tous désactivés par défaut sauf la bascule Love :

| Variable | Défaut | Effet |
|---|---|---|
| `FEATURE_EXPLORE_V2` | `false` | Bascule Explore vers le moteur V2 (orchestration) au lieu du moteur classique |
| `FEATURE_COMMUNITY_SIGNAL` | `false` | Signal communautaire (ADR-007) |
| `FEATURE_FEED_V2` | `false` | Recommandation de posts multi-sources (ADR-008) |
| `FEATURE_MESSAGE_RANKING` | `false` | Classement des messages (ADR-009) |
| `LOVE_RANKER_V2` | `on` | Moteur réciproque Love V2 ; `off` = chemin legacy `compatLove` (rollback) |

Le worker `community.quality` (03h00 UTC) calcule l'agrégat quotidien de qualité communauté (ADR-007).

:::warning Lire les spécifications avec prudence
Les documents de conception dans `docs/` (feed ranking, explore, moteurs Love V2) décrivent des cibles. Seuls les comportements activés par les variables ci-dessus et montés dans `app.ts`/`index.ts` sont décrits comme actifs dans ce site.
:::
