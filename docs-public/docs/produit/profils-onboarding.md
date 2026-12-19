---
title: Profils et onboarding
description: Inscription OTP/OAuth, onboarding, totem, réglages et 2FA.
sidebar_position: 2
---

# Profils et onboarding

## Parcours d'inscription

1. L'utilisateur demande un code OTP par e-mail (`POST /api/auth/send-otp`) ou se connecte via Google/Apple (`POST /api/auth/google`, `POST /api/auth/apple`).
2. Le code est vérifié (`POST /api/auth/verify-otp`), la session Redis est créée et le jeton est renvoyé au web.
3. L'onboarding (`POST /api/onboarding`, authentification requise) crée le profil complet : identité, cultures, intérêts, photo, réglages de confidentialité.

Le basculement OTP vers OAuth est géré par `POST /api/auth/login/switch-otp`. La vérification 2FA passe par `POST /api/auth/2fa/verify`.

## Profil et réglages

| Opération | Route |
|---|---|
| Lire mon profil | `GET /api/users/me` |
| Modifier mon profil | `PATCH /api/users/me` |
| Mettre à jour ma localisation déclarée | `PATCH /api/users/me/location` |
| Lire un profil tiers | `GET /api/users/:id` |
| Posts d'un utilisateur | `GET /api/users/:id/posts` |
| Karma (score d'activité) | `GET /api/users/me/karma`, `GET /api/users/:id/karma` |
| Exporter mes données | `GET /api/users/me/export` |
| Supprimer mon compte | `DELETE /api/users/me` (confirmation OTP préalable via `POST /api/users/me/delete-otp`) |

Les réglages utilisateur (`/api/settings`) couvrent les préférences de notification, la lecture automatique, et la 2FA TOTP (`POST /api/settings/2fa/start|verify|disable`, changement d'e-mail via `POST /api/settings/email/request|change`).

## Totem et identité culturelle

Le profil porte l'identité culturelle de la personne (traditions, tribus d'appartenance affichées, traits culturels). Ces attributs alimentent les vecteurs du culture-engine et les correspondances Love et follows.

## Confidentialité

- Compte public ou privé : voir [follows](./follows.md) et `PATCH /api/follows/me/privacy`.
- Découvrabilité et contacts : réglages de consentement (`GET/PATCH /api/consent/settings`).
- Localisation : opt-in explicite, audience configurable (voir [lieux et événements](./lieux-evenements.md)).
