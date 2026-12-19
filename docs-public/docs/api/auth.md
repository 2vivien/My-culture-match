---
title: Authentification
description: OTP, OAuth, sessions Redis, 2FA et rôles.
sidebar_position: 2
---

# Authentification

## Principe

L'authentification est implémentée dans le module `auth/` du backend (pas Better Auth, malgré le nom historique des variables `BETTER_AUTH_*`). Les sessions sont stockées dans Redis et les jetons sont signés avec `jose`.

## Endpoints

| Opération | Route | Auth requise |
|---|---|---|
| Demander un code OTP | `POST /api/auth/send-otp` | Non |
| Vérifier le code OTP | `POST /api/auth/verify-otp` | Non |
| Vérifier le code 2FA | `POST /api/auth/2fa/verify` | Session partielle |
| Basculer OTP vers OAuth | `POST /api/auth/login/switch-otp` | Non |
| OAuth Google | `POST /api/auth/google` | Non |
| OAuth Apple | `POST /api/auth/apple` | Non |
| Session courante | `GET /api/auth/session` | Oui |
| Déconnexion (révocation) | `POST /api/auth/logout` | Oui |

## Appeler une route protégée

```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/users/me
```

`requireAuth` (`auth/require-auth.ts`) valide le jeton et charge le contexte `{ userId, email }`. `requireAdmin` ajoute le contrôle de rôle administrateur. `optional-auth.ts` autorise les routes mixtes (feed public, recherche) où l'identité est optionnelle mais utilisée lorsqu'elle est présente.

## OTP et e-mails

Le code OTP est envoyé par le worker `email` : Brevo en production, Mailpit (SMTP local) en développement, ou transport `local` qui consigne les e-mails dans le fichier outbox (`EMAIL_OUTBOX_PATH`, utilisé en E2E/CI, aucun envoi réel).

## 2FA TOTP

L'activation et la désactivation se font dans les réglages (`/api/settings/2fa/*`). Une fois activée, la connexion exige un second facteur vérifié via `/api/auth/2fa/verify` avant l'accès complet.

## Révocation et expiration

La déconnexion révoque la session en Redis. Un cron (`session.cleanup`, 04h00) purge les sessions expirées. Les jetons révoqués ou expirés sont refusés sur toutes les routes protégées et sur la connexion socket.io.
