---
title: Stockage et recherche
description: MinIO presigné, traitement média, Meilisearch et Redis.
sidebar_position: 4
---

# Stockage et recherche

## Stockage objet (MinIO)

MinIO (compatible S3) stocke avatars, photos de posts, bannières de tribus, stories, notes vocales et pièces jointes. Le bucket est créé au démarrage (`ensureBucket`, nom `MINIO_BUCKET_NAME`, défaut `mcm-media`).

### Uploads présignés

Pour scaler, le client téléverse directement vers MinIO :

```
POST /api/uploads/request   > { presignedUrl, fileUrl }
Client > PUT presignedUrl > MinIO
POST /api/uploads/complete  > confirmation
GET  /api/uploads/:uploadId/status > état du traitement
```

L'API ne fait que signer et confirmer ; les gros fichiers ne transitent pas par le serveur API. Le traitement (Sharp pour les images, FFmpeg pour vidéo/audio) s'exécute ensuite dans le worker `media.process`.

## Recherche (Meilisearch)

Meilisearch indexe utilisateurs, posts et tribus, avec tolérance aux fautes de frappe. L'indexation est asynchrone (worker `search.index`) à chaque création, édition ou suppression. L'endpoint public est `GET /api/search`.

## Redis, usages multiples

| Usage | Détail |
|---|---|
| Cache | Réponses feed et profils, timelines |
| Compteurs atomiques | Likes, vues, commentaires, visiteurs de tribus (flush BullMQ) |
| Sessions | Jeton `jose`, blacklist de révocation, rate limiting OTP |
| Présence et saisie | Statut en ligne, typing |
| Feed timelines | `ZSET feed:{userId}` alimentés par le fanout |
| Adaptateur socket.io | Diffusion multi-instance |
| Quotas Love/agent | Fenêtres glissantes en ZSET Redis |
