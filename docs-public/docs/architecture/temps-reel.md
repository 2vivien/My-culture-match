---
title: Temps réel
description: socket.io, rooms, présence et adaptateur Redis.
sidebar_position: 4
---

# Temps réel

## Transport

Le backend expose socket.io sur le même serveur HTTP que Hono (`initSocketServer(server, redis)` dans `backend/src/infrastructure/websocket/index.ts`), avec l'adaptateur Redis (`@socket.io/redis-adapter`) pour diffuser entre plusieurs instances.

## Authentification de la connexion

Le jeton est lu depuis `socket.handshake.auth.token` ou l'en-tête `Authorization: Bearer`. La session est validée via le service de session Redis ; la connexion est refusée sans session valide. L'identifiant utilisateur est stocké dans `socket.data.userId`.

## Événements

Événements entrants (client vers serveur) :

| Événement | Effet |
|---|---|
| `join:conversation` | Rejoint la room de la conversation (vérification de l'accès) |
| `leave:conversation` | Quitte la room |
| `typing:start` / `typing:stop` | Diffuse l'indicateur de saisie aux autres participants |
| `message:read` | Marque un message comme lu et diffuse l'accusé |

Événements sortants (serveur vers client) :

| Événement | Usage |
|---|---|
| `typing:start`, `typing:stop` | Saisie en cours dans une conversation |
| `message:read` | Accusé de lecture |
| `presence:online`, `presence:offline` | Présence, diffusée seulement à l'audience autorisée (amis proches / participants), jamais en broadcast global |
| Événements ciblés via `emitToUser(userId, event, payload)` | Notifications temps réel vers la room personnelle `user:{id}` |

Chaque socket rejoint automatiquement `user:{userId}` à la connexion. La présence n'est émise au premier socket (`countUserSockets == 1`) et à la déconnexion du dernier socket.

:::warning Confidentialité de la présence
La présence est diffusée uniquement aux utilisateurs autorisés à voir la localisation/présence de la personne (politique d'audience dans `messages/presence-audience.ts` et `location/location.privacy.ts`). Ne diffusez jamais un événement de présence à tous les clients connectés.
:::

## Côté web

Le web utilise `socket.io-client` (`locationRealtime.ts`, hooks et services de messagerie). Les conversations se mettent à jour en temps réel sans rechargement ; les accusés de lecture et la saisie sont reflétés immédiatement.
