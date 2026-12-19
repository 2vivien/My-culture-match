# Flux de données du système

## Objectif

Reconstituer les scénarios principaux de circulation des données, étape par étape, avec les composants concernés — pour relier produit, technique et politique de confidentialité.

## Schéma simplifié

```
[Visiteur/Membre] ──HTTPS──▶ [Web SPA] ──REST /api──▶ [Backend Hono] ──▶ [PostgreSQL] (vérité)
                       │                                  │  ├─▶ [Redis] sessions/files/cache
                       │                                  │  ├─▶ [Meilisearch] index (file)
                       └──Socket.IO──▶ même backend       │  └─▶ [MinIO] médias (présignées)
                                                          └─▶ [Workers BullMQ] email/modération/
                                                              culture/médias/fanout/index
Prestataires externes (selon configuration) : Brevo (email), Sentry (erreurs),
Google/Apple (OAuth), OpenFreeMap (tuiles), DiceBear (avatars), embedding externe (si configuré)
```

## Flux principaux

| Flux | Étapes et composants | Effets différés |
|---|---|---|
| **Inscription/connexion** | OTP email (code 5 min) ou OAuth → session Redis/JWT → onboarding (âge ≥ 16 calculé depuis la naissance déclarée) | Email asynchrone (file `email`) |
| **Publication** | POST → BD + file `feed.fanout` (distribution aux abonnés) + file `search.index` (Meilisearch) + file `moderation.scan` (certains contenus) | Visibilité abonnés et présence en recherche différées |
| **Message** | Envoi → contrôles anti-spam/rate-limit → BD + broadcast Socket.IO → déclenchement mémoire relationnelle | Analyse mémoire asynchrone |
| **Téléversement média** | Demande d'URL présignée → PUT direct navigateur → MinIO → file `media.process` → référence en BD | Traitement média différé |
| **Tribu** | Création (owner) → adhésions/demandes → publications modérables → signalements (modérateurs de tribu, puis plateforme) | — |
| **Love** | Activation mutuelle + éligibilité (18+, consentements) → like/proposition → match → conversation dédiée | — |
| **Localisation** | Signal opt-in (précision/audience/expiration, fantôme) → Redis présence → carte temps réel ; périmée à 5 min sans signal | Présence expirée automatiquement |
| **Signalement** | Depuis menus d'actions → table `reports` → file modérateur de tribu (premier niveau) et/ou admin plateforme (liste + action codées) | Délai de traitement non promis |
| **Export** | `GET /api/users/me/export` → lectures plafonnées (10 000/liste) → redaction des secrets → JSON | — |
| **Suppression de compte** | Confirmation par code → révocation sessions → transaction BD (cascades, transfert de tribus, détachement modération) → purges Redis/Meilisearch « au mieux » → file de nettoyage médias (réessais) | Fichiers supprimés en différé ; sauvegardes hors flux (à confirmer) |

## Lecture pour la conformité

Chaque flux qui envoie des données à un tiers est identifié : email (Brevo), erreurs (Sentry), tuiles (OpenFreeMap), avatars (DiceBear), OAuth (Google/Apple), embeddings externes éventuels. Les flux purement internes (BD/Redis/Meilisearch/MinIO opérés par l'équipe) restent dans l'infrastructure propre — sous réserve de confirmation des pays d'hébergement (V-04).
