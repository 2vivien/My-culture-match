---
title: FAQ
description: Réponses courtes aux questions fréquentes.
sidebar_position: 2
---

# FAQ

## Quelle est la différence entre `docs/` et ce site ?

`docs/` et `backend/docs/` contiennent les spécifications et audits internes du projet (en français), qui décrivent aussi des cibles de conception. Ce site (`docs-public/`) est la documentation publique, vérifiée sur le code réel : il ne présente comme actif que ce qui est monté et démarré dans `app.ts`/`index.ts`.

## Pourquoi le backend exige-t-il `BREVO_API_KEY` même en local ?

Le schéma Zod de `backend/src/config/env.ts` rend cette variable obligatoire au démarrage. En local, renseignez une valeur factice et utilisez le transport `local` ou Mailpit (`EMAIL_TRANSPORT=local` en E2E/CI) pour ne rien envoyer réellement.

## Le backend utilise-t-il Better Auth ?

Non. L'authentification est maison (`auth/` : OTP, OAuth Google/Apple, sessions Redis, JWT `jose`, 2FA TOTP). Les noms `BETTER_AUTH_*` sont conservés pour compatibilité de configuration.

## Puis-je régénérer les migrations librement ?

Non. Les snapshots Drizzle sont partiels par rapport au journal : relisez le SQL généré, lancez `check:migrations`, et testez sur une base jetable. Voir [migrations](../donnees/migrations.md).

## Love V2 est-elle active ?

Oui, par défaut (`LOVE_RANKER_V2=on`). Repassez la variable à `off` pour revenir au chemin legacy `compatLove` (rollback sans changement de code).

## Les moteurs V2 du feed et de l'explorer sont-ils actifs ?

Non, par défaut : `FEATURE_FEED_V2`, `FEATURE_EXPLORE_V2`, `FEATURE_COMMUNITY_SIGNAL` et `FEATURE_MESSAGE_RANKING` valent `false`. Activez-les explicitement pour les évaluer.

## Où la documentation est-elle servie en production ?

Sous `/docs/` du même domaine que l'application web (`baseUrl: '/docs/'`). Le bouton « Documentation » du header web utilise `VITE_DOCS_URL` avec `/docs/` par défaut. En développement, le site écoute sur `http://localhost:3100/docs/`.

## Comment vérifier que tout fonctionne après installation ?

`GET /health/live` et `GET /health/ready` sur le backend, puis ouvrez le web sur `http://localhost:5173`. Voir [vérifier l'installation](../demarrage/verification.md).
