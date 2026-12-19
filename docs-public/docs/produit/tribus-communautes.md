---
title: Tribus et communautés
description: Création, adhésion, demandes, règles, modérateurs, flairs et sanctions.
sidebar_position: 4
---

# Tribus et communautés

Les tribus sont les communautés culturelles de My Culture Match. Une tribu peut être publique ou privée.

## Cycle de vie

| Opération | Route |
|---|---|
| Lister les tribus | `GET /api/tribes` |
| Mes tribus | `GET /api/tribes/mine` |
| Créer | `POST /api/tribes` |
| Détail | `GET /api/tribes/:id` |
| Modifier / supprimer | `PATCH /api/tribes/:id`, `DELETE /api/tribes/:id` |
| Rejoindre (tribu publique) | `POST /api/tribes/:id/join` |
| Demander à rejoindre (tribu privée) | demande puis approbation : `GET /api/tribes/:id/join-requests`, `POST /api/tribes/:id/join-requests/:userId/approve|decline`, `DELETE /api/tribes/:id/join-request` |
| Quitter | `DELETE /api/tribes/:id/leave` |
| Membres | `GET /api/tribes/:id/members` |

## Contenu de tribu

- Posts de la tribu : `GET /api/tribes/:id/posts`, `POST /api/tribes/:id/posts`.
- Épingler un post : `POST /api/tribes/:id/posts/:postId/pin`, `DELETE .../pin`.
- Upvote sur un post de tribu : `POST /api/tribu/posts/:id/upvote`.
- Flairs (étiquettes de posts) : `GET/POST /api/tribes/:id/flairs`, `DELETE /api/tribes/:id/flairs/:flairId`, `PUT /api/tribes/:id/posts/:postId/flair`.

## Gouvernance

- Règles : `GET /api/tribes/:id/rules`, `POST/PATCH/DELETE /api/tribes/:id/rules[/:ruleId]`.
- Modérateurs : `GET /api/tribes/:id/moderators`, `POST /api/tribes/:id/moderators`, `DELETE /api/tribes/:id/moderators/:userId`.
- Demandes de modérateur : `POST /api/tribes/:id/moderator-request`, liste et résolution (`accept`/`decline`, permission optionnelle `deletePosts`).
- Sanctions : `GET/POST /api/tribes/:id/sanctions`, `DELETE /api/tribes/:id/sanctions/:userId`.
- Signalements internes : `POST /api/tribes/:id/report`, `POST /api/tribes/:id/posts/:postId/report`, traitement via `GET /api/tribes/:id/reports` et `POST /api/tribes/:id/reports/:reportId/resolve`.
- Notifications de tribu : `GET/PATCH /api/tribes/:id/notifications`.
- Invitations : `POST /api/tribes/:id/invites`.

:::warning Permissions
Seuls le propriétaire et les modérateurs de la tribu peuvent modifier les règles, promouvoir des modérateurs, approuver les demandes d'adhésion ou sanctionner des membres. Ces contrôles sont vérifiés côté serveur dans les services de tribus.
:::
