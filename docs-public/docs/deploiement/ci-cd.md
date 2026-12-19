---
title: CI et CD
description: GitHub Actions backend et web, services CI et couverture.
sidebar_position: 1
---

# CI et CD

## Organisation factorisée

La CI du dépôt est factorisée depuis la PR #230 : une seule source pour l'environnement et les services.

- `.github/actions/setup-node-deps` : `setup-node` + `npm ci` + cache, paramétré par répertoire, lockfile et version Node. **Le checkout doit rester la première étape de chaque job** : GitHub résout le chemin d'une action locale avant d'exécuter ses steps.
- `.github/actions/start-services` : démarre `backend/docker-compose.ci.yml` et charge `backend/.env.ci` dans l'environnement.
- `backend/docker-compose.ci.yml` : source unique des services de test (Postgres, Redis, Meilisearch, serveur S3 de test).
- `backend/.env.ci` : source unique des variables CI (valeurs factices, non secrètes). Toute nouvelle variable d'environnement de test se place ici, pas dans les workflows.

**Node 22 partout** (valeur par défaut du composite). Ne revenez à Node 20 qu'en cas de régression d'un binaire natif (`sharp`, `esbuild`).

## Workflows

| Workflow | Déclenchement | Contenu |
|---|---|---|
| `ci.yml` (backend) | push/PR sur `backend/**` | lint ESLint, typecheck + build, unitaires (avec `check:migrations` + `migrate`), intégration, couverture (seuil 80 % dans `vitest.config.ts`) |
| `web-ci.yml` | push/PR web | typecheck + build, E2E Playwright (backend buildé, pas `tsx watch`) |
| `domain-validation.yml` | ciblé | Validation de domaine |
| `deploy.yml` | push `develop`/`main` + manuel | Build d'image GHCR, smoke test, déploiement (voir production) |

## Tests en CI

- Unitaires : Vitest sur `tests/unit` (logique métier pure).
- Intégration : Vitest sur `tests/integration`, services réels via le compose CI.
- Couverture : seuil de 80 % d'instructions dans `backend/vitest.config.ts` (le dépôt signale une couverture passée à 76,9 % dans l'audit : le job peut rester rouge tant que le seuil n'est pas atteint ou révisé).

:::warning E2E web
L'E2E web démarre le backend **buildé** (`npm run build` puis `node dist/index.js`), pas en mode watch. Vérifiez ce point si un test E2E échoue alors que le typecheck local passe.
:::
