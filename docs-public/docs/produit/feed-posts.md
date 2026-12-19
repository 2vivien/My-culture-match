---
title: Feed et posts
description: Publication, likes, commentaires, votes, sondages, partages et enregistrements.
sidebar_position: 3
---

# Feed et posts

## Feed

`GET /api/feed` renvoie le feed selon le mode demandé (`following` ou `for-you`), avec pagination curseur. Le feed Following repose sur les timelines Redis alimentées par le fanout ; le feed For You est calculé à la demande et mis en cache.

Authentification optionnelle : les visiteurs non connectés peuvent recevoir une sélection publique limitée selon la configuration.

## Posts

| Opération | Route |
|---|---|
| Créer un post | `POST /api/posts` |
| Lire le détail (authentifié) | `GET /api/posts/:id` |
| Lire le détail (public) | même chemin, module public monté avant le module protégé |
| Modifier / supprimer | `PATCH /api/posts/:id`, `DELETE /api/posts/:id` |
| Aimer | `POST /api/posts/:id/like` |
| Partager | `POST /api/posts/:id/share` |
| Enregistrer / retirer | `POST /api/posts/:id/save`, `DELETE /api/posts/:id/save` |
| Mes enregistrements | `GET /api/posts/saves/list` |

La création déclenche, selon le contenu : traitement média (worker `media.process`), indexation Meilisearch (`search.index`), fanout vers les followers (`feed.fanout`), analyse de modération (`moderation.scan`) et mise à jour des compteurs.

## Commentaires et votes

- `POST /api/posts/:id/comments`, `GET /api/posts/:id/comments` (public et authentifié), `PATCH`/`DELETE /api/posts/:id/comments/:commentId`.
- Vote sur un commentaire : `POST /api/posts/:id/comments/:commentId/vote`.

## Sondages dans les posts

- `POST /api/posts/:id/poll/vote` : voter.
- `GET /api/posts/:id/poll/results` : résultats.

## États à connaître

- **Chargement** : le web affiche des squelettes pendant le fetch (TanStack Query).
- **Vide** : un feed sans suivi affiche des suggestions d'utilisateurs à suivre.
- **Erreur** : le format d'erreur standard (`{ error: { code, message } }`) est affiché avec action de réessai.
- **Modération** : un contenu masqué par la modération n'est plus distribué ; l'auteur voit son historique via safety (voir [modération](./moderation-safety.md)).
