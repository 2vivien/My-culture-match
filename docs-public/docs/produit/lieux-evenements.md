---
title: Lieux, événements et carte
description: Lieux culturels, check-ins, notes de carte, événements RSVP et People Nearby.
sidebar_position: 10
---

# Lieux, événements et carte

## Lieux culturels

| Opération | Route |
|---|---|
| Lister les lieux (avec filtres) | `GET /api/places` |
| Mes lieux | `GET /api/places/mine` |
| Proposer un lieu | `POST /api/places` (approbation admin requise) |
| Supprimer un lieu proposé | `DELETE /api/places/:id` |
| Enregistrer / retirer un lieu | `POST /api/places/saved`, `DELETE /api/places/saved/:placeId` |
| Lieux enregistrés | `GET /api/places/saved` |
| Modération admin | `GET /api/admin/places`, `POST /api/admin/places/:id/approve|reject` |

Un lieu proposé n'apparaît publiquement qu'après approbation par un administrateur.

## Événements

- `GET /api/events`, `POST /api/events`, `GET /api/events/:id`, `DELETE /api/events/:id`.
- Participation : `POST /api/events/:id/rsvp` (réponse du participant).

## Carte et localisation

La carte combine stories de carte, notes épinglées, check-ins et personnes à proximité, toujours sous réserve des réglages de confidentialité de chaque utilisateur.

| Opération | Route |
|---|---|
| Réglages de localisation | `GET/PATCH /api/location/settings` |
| Audience de partage | `GET/PUT /api/location/audience` |
| Portée (« reach ») | `GET /api/location/reach` |
| Amis proches | `GET /api/location/close-friends`, `PUT /api/location/close-friends/:memberId`, `DELETE ...` |
| Notification de proximité | `GET/PATCH /api/location/nearby-notify` |
| Battement de présence | `POST /api/location/heartbeat` |
| Personnes à proximité | `GET /api/location/nearby` |
| Géocodage | `GET /api/location/geocode` |
| Notes de carte | `GET/POST /api/location/notes`, `DELETE /api/location/notes/:id` |
| Check-ins | `GET /api/location/checkins`, `GET /api/location/checkins/me`, `POST /api/location/checkins`, `DELETE /api/location/checkins/me` |

Les positions sont floutées avant diffusion (secret HMAC dédié `LOCATION_JITTER_SECRET`, à défaut le secret d'authentification). Les communautés vérifient l'opt-in de diffusion avant tout affichage. Voir les politiques `location/location.privacy.ts` et `location/location.policy.ts`.

## Liens de partage de carte

- Créer un lien temporaire : `POST /api/map/share-links` ; lister/révoquer : `GET/DELETE /api/map/share-links[/:id]`.
- Page publique du lien : `GET /api/map/share/:token` (côté web : `/partage/:token`, page autonome qui n'écrit jamais dans les stores).

:::warning Expiration et purge
Les notes de carte, check-ins partagés et liens de partage ont des durées de vie limitées, purgées par des crons dédiés (`map-notes.cleanup`, `map-checkins.cleanup`, `map-share-links.cleanup`). Un lien révoqué ou expiré renvoie une erreur uniforme, sans divulguer les données associées.
:::
