---
title: Modération, safety et consentement
description: Signalements, blocages, mutations, appels et consentement.
sidebar_position: 11
---

# Modération, safety et consentement

## Modération automatique

Le worker `moderation.scan` (avec sa dead-letter queue `moderation.scan.dlq`) analyse les posts, commentaires et stories à la publication. Un contenu toxique est masqué et une action de modération est journalisée, visible par son auteur dans son historique.

## Signalements utilisateur

- `POST /api/reports` : signaler un contenu ou un utilisateur.
- Côté tribus : signalements internes traités par les modérateurs de la tribu (voir [tribus](./tribus-communautes.md)).

## Safety : blocage, mutation, appels

| Opération | Route |
|---|---|
| Utilisateurs bloqués | `GET /api/safety/blocked`, `POST /api/safety/blocked/:userId`, `POST /api/safety/unblocked/:userId` |
| Utilisateurs mutés (masqués) | `GET /api/safety/muted`, `POST /api/safety/muted/:userId`, `POST /api/safety/unmuted/:userId` |
| Signaler | `POST /api/safety/report` |
| Mon historique de modération | `GET /api/safety/moderation-history` |
| Contester une décision | `POST /api/safety/appeals` |

Le blocage est bidirectionnel : deux personnes bloquées ne peuvent ni se contacter, ni se voir dans les recommandations. La mutation masque le contenu d'une personne sans bloquer la relation.

## Administration globale

Sous le préfixe `/api/admin` (rôle administrateur exigé) : liste des utilisateurs, bannissement/débannissement, signalements et appels à traiter, statistiques et journal d'activité. Voir la [référence API](../api/rest.md).

## Consentement

`GET/PATCH /api/consent/settings` expose les préférences qui gouvernent :

- L'acceptation des nouveaux contacts (messagerie).
- La découvrabilité (apparition dans la recherche, les suggestions et Love).
- Les interactions Love (qui peut liker, qui peut demander).

Ces préférences sont appliquées côté serveur à chaque création de conversation et à chaque calcul de candidats.

## Événements d'abus

Les événements d'abus détectés sont journalisés (module `safety/abuse.*`) avec une purge dédiée (`abuse-events.cleanup`) et conservés selon la politique de rétention du module.
