---
title: Stories et notifications
description: Stories éphémères et notifications in-app temps réel.
sidebar_position: 9
---

# Stories et notifications

## Stories

| Opération | Route |
|---|---|
| Lister les stories visibles | `GET /api/stories` |
| Publier une story | `POST /api/stories` |
| Marquer une story comme vue | `POST /api/stories/:id/view` |

Les stories expirent après 24 heures. Le backend les purge par un cron propre (`startStoriesCleanup`, toutes les heures) en plus du traitement média à la publication. Les stories liées à la carte sont lues via `GET /api/location/stories`.

## Notifications in-app

Les notifications sont persistées en PostgreSQL puis diffusées en temps réel via socket.io (room personnelle `user:{id}`).

| Opération | Route |
|---|---|
| Lister (paginé) | `GET /api/notifications` |
| Compteur non-lus (badge sidebar) | `GET /api/notifications/unread-count` |
| Marquer une notification comme lue | `PATCH /api/notifications/:id` |
| Tout marquer comme lu | `POST /api/notifications/read-all` |
| Accepter / décliner depuis la notification | `POST /api/notifications/:id/accept|decline` |

Types couverts : likes, commentaires, demandes de suivi, matches Love, invitations de tribu, mentions et messages. Les e-mails transactionnels critiques (OTP, bienvenue) passent par le worker `email` (Brevo en production, Mailpit en local) ; les notifications sociales restent in-app.

## Événements produit

Les événements d'usage (analytics) sont reçus sur les routes du module `analytics/product-events.routes.ts` (montées sous `/api`), avec une politique de rétention dédiée (purge `product-events.purge`). Aucun événement ne doit contenir de donnée personnelle en clair au-delà de ce que prévoit la politique du module.
