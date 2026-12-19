---
title: Vérifier l'installation
description: Healthchecks, typecheck, lint et tests de base.
sidebar_position: 5
---

# Vérifier l'installation

Après le démarrage, vérifiez chaque couche séparément.

## 1. Sondes de santé du backend

```bash
curl http://localhost:3000/health/live    # processus en vie
curl http://localhost:3000/health/ready   # database, redis, meilisearch, minio
curl http://localhost:3000/health         # contrôle rapide Postgres
```

`/health/ready` renvoie `200` avec `status: "ok"` et le détail `checks` lorsque toutes les dépendances répondent, sinon `503` avec `status: "degraded"`.

## 2. Qualité de code

À la racine :

```bash
npm run typecheck   # backend tsc + web tsc
npm run lint        # backend eslint + web tsc
```

## 3. Tests

```bash
npm test                          # backend : unitaires + intégration (nécessite les services)
npm run test:unit --prefix backend
npm run test:integration --prefix backend
npm run test:e2e --prefix myculturematch-web
```

Les tests d'intégration supposent Postgres, Redis, Meilisearch et MinIO accessibles (Docker Compose local ou services CI). Pour lancer un seul fichier ou un seul test :

```bash
npx vitest run tests/integration/posts.test.ts
npx vitest run -t "nom du test"
```

:::warning Couverture des tests
Notez que `backend/src/modules/consent/consent.policy.test.ts`, colocalisé dans `src/`, n'est pas couverts par les patterns Vitest (`tests/**` uniquement) selon `CLAUDE.md`. Le seuil de couverture CI (80 % d'instructions) vit dans `backend/vitest.config.ts`.
:::

## 4. Vérification documentaire

Ce site se vérifie avec :

```bash
cd docs-public
npm run build
```

Un build vert garantit l'absence de liens cassés (`onBrokenLinks: 'throw'` dans `docusaurus.config.ts`).
