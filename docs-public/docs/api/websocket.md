---
title: WebSocket temps réel
description: socket.io, authentification, rooms et événements.
sidebar_position: 3
---

# WebSocket temps réel

Le transport temps réel est socket.io, servi depuis le même port HTTP que l'API REST (voir [architecture temps réel](../architecture/temps-reel.md) pour le détail serveur).

## Connexion

- Le jeton est fourni dans `auth.token` du handshake ou dans l'en-tête `Authorization: Bearer`.
- Sans session Redis valide, la connexion est refusée.
- À la connexion, le socket rejoint `user:{userId}`.

## Événements client vers serveur

| Événement | Argument | Effet |
|---|---|---|
| `join:conversation` | ID de conversation | Rejoint la room après vérification de participation |
| `leave:conversation` | ID de conversation | Quitte la room |
| `typing:start` | ID de conversation | Diffuse `typing:start` aux autres participants |
| `typing:stop` | ID de conversation | Diffuse `typing:stop` |
| `message:read` | ID de conversation, ID de message | Marque le message comme lu et diffuse l'accusé |

## Événements serveur vers client

| Événement | Contenu |
|---|---|
| `typing:start` / `typing:stop` | `{ conversationId, userId }` |
| `message:read` | `{ conversationId, messageId, userId }` |
| `presence:online` / `presence:offline` | `{ userId }`, seulement à l'audience autorisée |
| Nouveaux messages et notifications | Diffusés vers la room de conversation ou la room personnelle via `emitToUser` |

## Exemple client (web)

```ts
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: { token: localStorage.getItem('token') ?? undefined },
});
socket.emit('join:conversation', conversationId);
socket.on('typing:start', ({ conversationId, userId }) => {
  // afficher « en train d'écrire »
});
```

:::warning Ne jamais diffuser la présence à tous
La présence est volontairement restreinte à l'audience autorisée. N'utilisez jamais un broadcast global pour les événements de présence ou de localisation.
:::
