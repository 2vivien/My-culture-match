---
title: Follows (suivi)
description: Suivre, demandes de suivi, confidentialité, suggestions et blocage.
sidebar_position: 5
---

# Follows (suivi)

Le suivi relie les profils et alimente le feed Following.

## Actions de base

| Opération | Route |
|---|---|
| Suivre | `POST /api/users/:id/follow` |
| Se désabonner | `DELETE /api/users/:id/follow` |
| Statut de suivi d'un utilisateur | `GET /api/follows/status/:id` |
| Statuts groupés | `GET /api/follows/statuses?ids=...` |
| Abonnés d'un compte | `GET /api/follows/followers/:id` |
| Comptes suivis | `GET /api/follows/following/:id` |

Le suivi est soumis à un rate limiting dédié (`follows.rate.ts`). Sur un compte privé, le suivi crée une demande au lieu d'une relation immédiate.

## Demandes de suivi

- `GET /api/follows/requests` : demandes reçues.
- `POST /api/follows/requests/:id/accept` : accepter.
- `DELETE /api/follows/requests/:id` : refuser ou annuler.

## Confidentialité et blocage

- `PATCH /api/follows/me/privacy` : basculer son compte entre public et privé.
- `POST /api/follows/:id/block` : bloquer (voir aussi `safety/` pour muter/bloquer de façon transversale).

## Suggestions

`GET /api/follows/suggestions` propose des comptes à suivre. Le moteur de suggestions combine plusieurs sources, un scoring multi-dimensionnel, un filtrage d'éligibilité, une diversification MMR et des raisons affichées à l'utilisateur (`follow-suggestion.*`). Un cron quotidien (`user.suggestions`, 03h00) régénère les suggestions ; l'utilisateur peut écarter une suggestion via `POST /api/follows/suggestions/:id/dismiss`.

Les paramètres de recommandation d'amis sont documentés dans la spécification interne `docs/RECOMMANDATIONS_AMIS_PARAMETRES.md` ; seuls les comportements du service actif sont décrits ici.
