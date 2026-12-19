---
title: Messagerie
description: Conversations temps réel, réactions, réponses, épingles et messages temporels.
sidebar_position: 7
---

# Messagerie

## Conversations

| Opération | Route |
|---|---|
| Créer une conversation | `POST /api/conversations` (contrôle de consentement au contact) |
| Lister mes conversations | `GET /api/conversations` |
| Lire l'historique (curseur) | `GET /api/conversations/:id/messages` |
| Envoyer un message | `POST /api/conversations/:id/messages` (idempotence supportée) |
| Marquer comme lu | `POST /api/conversations/:id/read` |
| Raccourci historique | `GET /api/messages` |
| Basculer les notifications d'une conversation | `POST /api/messages/:id/notifications` |
| Compteur non-lus total | `GET /api/messages/unread-count` |

L'envoi est inspecté avant persistance (contrôle du contenu sortant) et protégé par une clé d'idempotence lorsque le client la fournit. La création est refusée si la personne n'accepte pas les nouveaux contacts dans ses préférences de consentement (`CONTACT_CONSENT_REQUIRED`).

## Messages enrichis (V2)

- Historique enrichi (réactions + réponses) : `GET /api/conversations/:id/messages/enhanced`.
- Réagir : `POST /api/conversations/:id/messages/:messageId/reactions`.
- Modifier / supprimer : `PATCH` / `DELETE /api/conversations/:id/messages/:messageId`.
- Répondre à un message : `POST /api/conversations/:id/messages/reply`.
- Épingler : `POST /api/conversations/:id/messages/:messageId/pin`, `GET /api/conversations/:id/pins`.
- Saisie en cours : `POST /api/conversations/:id/typing` (en plus des événements socket.io).

## Temps réel

Les messages, accusés de lecture et indicateurs de saisie sont diffusés via socket.io (voir [temps réel](../architecture/temps-reel.md)). L'accès à chaque conversation est vérifié côté serveur (`assertParticipant`) à chaque opération.

## Messages temporels

Les messages temporels sont des messages programmés à apparaître plus tard dans la conversation :

- `POST /api/conversations/:id/temporal-messages` (créer)
- `GET /api/conversations/:id/temporal-messages` (lister)
- `DELETE /api/conversations/:id/temporal-messages/:temporalMessageId` (supprimer avant révélation)

Un cron (`temporal-message.reveal`, chaque minute) révèle les messages échus et notifie les participants. Voir la spécification `docs/TEMPORAL_MESSAGES.md`.

## Pièces jointes et médias

Les fichiers (images, audio, documents) passent par les uploads présignés vers MinIO (`POST /api/uploads/request|complete`), puis sont traités par le worker média. Les notes vocales et fichiers sont référencés dans le message (`file { name, size }` côté front).
