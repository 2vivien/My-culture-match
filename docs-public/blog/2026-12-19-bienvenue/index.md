---
slug: bienvenue
title: Bienvenue dans la documentation publique
authors: [mcm]
tags: [documentation]
description: Ouverture du site de documentation publique My Culture Match.
---

# Bienvenue dans la documentation publique

Le site de documentation publique de My Culture Match est maintenant disponible sous `/docs/` en production, et sur `http://localhost:3100/docs/` en développement.

<!-- truncate -->

## Au programme

- Démarrage rapide et installation complète (backend Hono + web Vite/React, Docker Compose).
- Architecture détaillée : modules backend, routage web History API, temps réel socket.io, feed et culture-engine.
- Référence produit : profils, feed, tribus, follows, Love, messagerie temps réel et messages temporels, recherche, lieux et événements, modération et consentement.
- API REST `/api`, authentification OTP/OAuth, format d'erreur standard.
- Configuration par variables d'environnement, workers BullMQ et migrations Drizzle (avec l'avertissement sur les snapshots partiels).

Tout le contenu est vérifié sur le code réel du dépôt : routes montées dans `app.ts`, workers démarrés dans `index.ts`, variables validées dans `env.ts`.
