---
title: Production
description: Image GHCR, smoke test, staging automatique et production manuelle.
sidebar_position: 2
---

# Production

## Pipeline de déploiement

Le workflow `deploy.yml` :

1. **Build et push** de l'image backend vers GHCR (`ghcr.io/<repo>/backend`), tags `sha-<40 caractères>`, `staging` (branche `develop`) et `latest` (branche `main`), avec cache GitHub Actions.
2. **Smoke test** : génération de secrets éphémères, démarrage des services internes du compose de prod (Postgres, Redis, Meilisearch), serveur S3 de test à la place de MinIO, puis vérification de l'image buildée.
3. **Déploiement** : staging automatique depuis `develop` ; production uniquement en déclenchement manuel (`workflow_dispatch`).

## Migrations en production

Après le build, les migrations s'appliquent via le bundle de production :

```bash
npm run build --prefix backend     # scripts/build.mjs > dist/
npm run migrate:prod --prefix backend   # node dist/migrate.js
```

:::warning Limite connue MinIO en production
L'image MinIO référencée par `backend/docker-compose.prod.yml` n'est plus publiée (constat de l'audit du dépôt, repris dans le smoke test CI qui utilise `adobe/s3mock`). Choisissez un fournisseur de stockage objet de remplacement avant de reconstruire une pile de production depuis zéro, et remplacez les identifiants de développement, que le backend refuse au démarrage en production.
:::

## Ce qui n'est pas automatisé

- Le déploiement de production reste manuel.
- Les migrations récentes (notamment 0020 à 0033) demandent un essai sur base jetable avant application.
- Aucune restauration automatique n'est documentée : prévoyez les sauvegardes Postgres et les tests de restauration hors CI.
