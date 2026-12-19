---
title: Workers et queues BullMQ
description: Toutes les queues démarrées au boot, crons et fermeture gracieuse.
sidebar_position: 3
---

# Workers et queues BullMQ

Toutes les tâches de fond utilisent BullMQ sur Redis. Elles sont démarrées dans `backend/src/index.ts` au boot du processus unique, et fermées dans l'ordre lors du shutdown (SIGINT/SIGTERM, avec filet de sécurité à 10 secondes).

## Queues métier

| Queue | Rôle | Où |
|---|---|---|
| `email` | Envoi Brevo ou outbox local (OTP, transactionnels) | `email/email.queue.ts` |
| `counters.flush` | Flush périodique des compteurs Redis vers PostgreSQL | `feed/counters.queue.ts` |
| `feed.fanout` | Pousse les posts dans les timelines Redis des followers | `feed/feed.queue.ts` |
| `moderation.scan` (+ DLQ) | Analyse toxique des posts, commentaires, stories | `moderation/moderation.queue.ts` |
| `culture-engine.batch` | Batch nocturne vecteurs + santé | `culture-engine/batch.queue.ts` |
| `post.embedding` | Embeddings des posts pour le feed | `culture-engine/embedding.queue.ts` |
| `media.process` | Thumbnails, dimensions, détection (Sharp/FFmpeg) | `media/media.queue.ts` |
| `search.index` | Indexation Meilisearch (posts, tribus) | `search/search.queue.ts` |
| `account.media-cleanup` | Suppression des fichiers MinIO d'un compte supprimé (RGPD) | `users/account-cleanup.queue.ts` |
| `community.quality` | Agrégat quotidien qualité communauté (03h00 UTC) | `recommendation/workers/community-quality.queue.ts` |

## Crons

Définis dans `workers/crons.ts` (`startCronWorkers`) :

| Queue | Cadence | Rôle |
|---|---|---|
| `presence.cleanup` | toutes les 5 minutes | Purge des clés de présence Redis |
| `session.cleanup` | 04h00 | Sessions expirées |
| `user.suggestions` | 03h00 | Régénération des suggestions de follow |
| `temporal-message.reveal` | chaque minute | Révélation des messages temporels échus |
| Purges de rétention | planifiées | Événements Love, abus, produit ; notes et check-ins de carte ; liens de partage ; mémoire agent ; snapshots Love ; demandes Love expirées |

En plus des crons, `startStoriesCleanup` purge les stories expirées toutes les heures.

## Métriques des queues

`startQueueMetricsSampler` échantillonne la profondeur de chaque queue pour Prometheus (email, moderation + DLQ, culture-engine batch/embeddings, media, search, feed fanout, community quality).

## Ajouter un worker

1. Créez le fichier `*.queue.ts` du domaine (queue + worker + fermeture).
2. Enregistrez le démarrage et la fermeture dans `backend/src/index.ts` (fonction `shutdown`).
3. Ajoutez la queue à la liste du sampler de métriques.
