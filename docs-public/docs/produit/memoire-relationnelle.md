---
title: Mémoire relationnelle
description: Timeline, récapitulations, capsules et boîte à souvenirs partagés.
sidebar_position: 12
---

# Mémoire relationnelle

La mémoire relationnelle construit, pour chaque conversation, une mémoire structurée des échanges : résumé automatique, faits saillants et souvenirs partagés.

## Endpoints

| Opération | Route |
|---|---|
| Timeline de la relation | `GET /api/conversations/:id/relationship-timeline` |
| Reconstruire la mémoire V2 | `POST /api/conversations/:id/relationship-timeline/rebuild` |
| Récapitulations | `GET /api/conversations/:id/recaps`, `POST /api/conversations/:id/recaps` (période : jour, semaine, mois) |
| Capsules souvenirs | `POST /api/conversations/:id/capsules` |
| Boîte à souvenirs partagés | `GET /api/conversations/:id/memory-box`, `POST /api/conversations/:id/memory-box`, `PATCH /api/conversations/:id/memory-box/:memoryId`, `DELETE /api/conversations/:id/memory-box/:memoryId` |

## Règles

- L'accès est limité aux participants de la conversation (contrôle serveur systématique).
- Une capsule exige une note ou un média (`EMPTY_CAPSULE` sinon).
- La boîte à souvenirs est partagée : chaque participant peut y ajouter, la corriger ou en retirer un élément ; les modifications sont tracées.
- Les bornes de taille et de rétention sont centralisées dans `relationship-memory.bounds.ts`.

## Assistant agent (privé)

Le module `agent/` fournit un assistant privé access par conversation : reformulation et traduction de messages, aide à l'onboarding et synthèse vocale. Il est désactivé par défaut (`AGENT_MESSAGING_ENABLED=false`) et soumis à des quotas journaliers par utilisateur (transcriptions, tours d'onboarding, tours de messagerie, lectures à voix haute). Endpoints sous `/api/agent/...` : conversations d'assistant, tours (`/agent/onboarding/turns`, `/agent/messaging/turns`), transcriptions (`POST /agent/transcriptions`), synthèse (`POST /agent/messages/:id/speech`) et signaux rejetables par l'utilisateur (`GET /agent/signals`, `POST /agent/signals/:id/reject`).
