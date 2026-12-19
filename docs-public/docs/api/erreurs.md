---
title: Erreurs et codes
description: Format standard, codes métier et interprétation côté client.
sidebar_position: 4
---

# Erreurs et codes

## Format standard

Toutes les erreurs de l'API sont formatées ainsi :

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Données invalides",
    "details": [{ "field": "email", "message": "Format invalide" }]
  }
}
```

Le handler global est `backend/src/middleware/error-handler.ts`. Les erreurs non gérées sont journalisées (Pino), envoyées à Sentry si configuré, et renvoyées au client avec le code générique `INTERNAL_ERROR` (aucune fuite de pile).

## Codes HTTP et codes métier

| Statut HTTP | Code | Signification |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Corps ou paramètres invalides (détail par champ) |
| 400 | codes métier (`AppError`) | Règle métier refusée (par exemple `EMPTY_CAPSULE`, `CONTACT_CONSENT_REQUIRED`) |
| 401 | `UNAUTHORIZED` | Jeton absent, expiré, révoqué ou token de métriques invalide |
| 403 | `FORBIDDEN` | Authentifié mais non autorisé (rôle, appartenance, consentement) |
| 404 | `NOT_FOUND` | Route ou ressource introuvable |
| 410 | `USE_SNAPSHOT_ACTIONS` | Endpoint retiré (Love swipe en mode `enforce`) |
| 429 | rate limiting | Limite de débit atteinte (follows, OTP, quotas Love/agent) |
| 500 | `INTERNAL_ERROR` | Erreur interne (voir les logs serveur) |

## Interprétation côté client

- Sur `VALIDATION_ERROR`, affichez `details[].message` champ par champ.
- Sur `401`, redirigez vers l'écran de connexion après avoir tenté un rafraîchissement de session si disponible.
- Sur `410`, mettez à jour le client pour utiliser les actions de snapshot Love.
- Ne jamais afficher `INTERNAL_ERROR` tel quel à l'utilisateur final : montrez un message générique et proposez un réessai.

## Idempotence

L'envoi de messages accepte une clé d'idempotence côté client : une réémission avec la même clé ne crée pas de doublon (`withIdempotency` dans le module messages).
