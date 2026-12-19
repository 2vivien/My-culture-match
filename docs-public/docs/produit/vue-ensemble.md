---
title: Vue d'ensemble produit
description: Carte des fonctionnalités et de leurs dépendances.
sidebar_position: 1
---

# Vue d'ensemble produit

Cette page relie les fonctionnalités entre elles. Aucune n'est isolée : conditions d'accès, dépendances et effets sont indiqués pour chacune.

## Carte fonctionnelle

| Fonctionnalité | Accès | Dépendances principales | Effets |
|---|---|---|---|
| Inscription et onboarding | Public puis authentifié | OTP e-mail ou OAuth Google/Apple | Crée le profil, le totem culturel et les réglages |
| Profil (totem) | Lecture publique/privée selon réglages | Auth, consentement, localisation optionnelle | Base du feed, de Love et des suggestions |
| Feed et posts | Mixte (public partiel) | Follows, tribus, culture-engine, compteurs Redis | Fanout, indexation Meilisearch, notifications |
| Tribus (communautés) | Public ou privé selon la tribu | Rôles membre/modérateur/propriétaire | Posts de tribu, règles, sanctions, flairs |
| Follows | Authentifié | Confidentialité du compte, blocages | Alimente le feed Following et les suggestions |
| Love | Authentifié, profil Love requis | Consentement, quotas, snapshots | Candidats, demandes, match mutuel, conversation |
| Messagerie | Participants uniquement | Consentement au contact, blocages | Temps réel socket.io, mémoire relationnelle |
| Stories | Authentifié | Expiration 24 h (cron) | Stories de profil et de carte |
| Recherche / Explorer | Mixte | Meilisearch, culture-engine | Découverte utilisateurs, posts, tribus |
| Lieux et événements | Authentifié (+ modération admin) | Approbation des lieux proposés | Carte, check-ins, RSVP |
| Notifications | Propriétaire uniquement | Événements feed, Love, follows | In-app + temps réel, badge non-lus |
| Modération et safety | Authentifié / administrateur | Signalements, appels | Masquage, sanctions, historique |

## Rôles

- **Invité** : lecture publique limitée (détail de post public, commentaires publics, lien de partage de carte `/partage/:token`).
- **Utilisateur authentifié** : publier, suivre, rejoindre des tribus, Love, messagerie.
- **Modérateur de tribu** : gérer les posts, règles et sanctions de sa tribu (permissions granulaires, par exemple suppression de posts).
- **Administrateur** : modération globale (signalements, appels, bannissement, approbation des lieux).

Les protections effectives sont côté serveur (`requireAuth`, `requireAdmin`, vérifications de rôle dans les services). Une protection uniquement dans l'interface ne vaut pas autorisation.

## Règles transverses

- Le consentement (`consent/`) contrôle qui peut contacter qui, qui est découvrable, et les interactions Love.
- Le blocage (`safety/`) filtre les interactions dans les deux sens.
- La localisation est optionnelle et soumise à opt-in, avec floutage des positions et audience restreinte (amis proches).
