---
title: Love
description: Profil Love, recherche conversationnelle, candidats, demandes et quotas.
sidebar_position: 6
---

# Love

Love est le matching amoureux de My Culture Match. Il repose sur un profil dédié, des critères explicites, un moteur de réciprocité et une recherche conversationnelle en langage naturel.

## Profil Love

- `GET /api/love/profile`, `PUT /api/love/profile` : lire et mettre à jour le profil Love (description, critères, préférences dures).
- Le profil Love est distinct du profil culturel général : il contrôle la découvrabilité amoureuse et les critères de recherche.

## Parcours de recherche

1. L'utilisateur décrit sa recherche (texte libre ou critères structurés) : `POST /api/love/search`, confirmé par `POST /api/love/searches`.
2. Le moteur renvoie un snapshot de candidats (`GET /api/love/snapshots/:id`), sur lequel l'utilisateur agit : `POST /api/love/snapshots/:id/actions` (aimer, passer, bloquer selon l'action).
3. Les impressions sont tracées : `POST /api/love/snapshots/:id/impressions`.
4. La conversation d'analyse (`POST /api/love/conversation`) affine la recherche en langage naturel.

Le moteur réciproque V2 (`LOVE_RANKER_V2=on` par défaut) score les paires dans les deux sens ; repasser la variable à `off` réactive le chemin legacy `compatLove` sans redéploiement du code.

## Candidats et demandes

| Opération | Route |
|---|---|
| Candidats actifs | `GET /api/love/active` |
| Candidat individuel | `GET /api/love/candidates/:id` |
| Liste des candidats | `GET /api/love/candidates` |
| Demandes reçues | `GET /api/love/requests` |
| Demandes envoyées | `GET /api/love/requests/outgoing` |
| Accepter / décliner | `POST /api/love/requests/:userId/accept|decline` |
| Annuler une demande envoyée | `POST /api/love/requests/outgoing/:userId/cancel` |
| Quota de recherche | `GET /api/love/search/quota` |

Lorsqu'un match mutuel se produit, une conversation de messagerie est créée et les deux personnes sont notifiées.

## Retrait du swipe historique

`POST /api/love/swipe` est l'ancien endpoint de swipe. La variable `LOVE_SWIPE_REQUIRES_SNAPSHOT` vaut `log` par défaut (appel accepté mais compté et journalisé) ; en mode `enforce`, l'appel est refusé avec `410 USE_SNAPSHOT_ACTIONS` et les clients doivent utiliser les actions de snapshot. Activez `enforce` après une période sans appels legacy.

## Quotas

Par défaut : 3 recherches sur fenêtre glissante de 7 jours, 30 requêtes structurées par jour UTC, 12 appels d'analyse conversationnelle par jour UTC. Toutes ces limites valent `0` pour illimité. Voir la page [environnement backend](../configuration/environnement-backend.md).

## IA conversationnelle (optionnel)

Lorsque `AI_PROVIDER` n'est pas défini, Love utilise un parser déterministe sécurisé, sans appel externe. Configurer `AI_PROVIDER`/`AI_MODEL`/`AI_BASE_URL`/`AI_API_KEY` active un fournisseur compatible OpenAI, Anthropic ou factice (tests). La voix (dictée STT, lecture TTS) suit le même principe : absente, elle est désactivée. Voir [drapeaux de fonctionnalités](../configuration/features-flags.md).
