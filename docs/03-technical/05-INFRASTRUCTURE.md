# Infrastructure

## Objectif

Décrire les environnements et services réellement présents dans le dépôt — développement, CI, et ce qui est démontrable pour la production.

## Développement local (CONFIRMÉ)

- Racine : `npm run dev` lance backend + web en parallèle (installations séparées par sous-projet requises).
- Stack complète : `docker compose up -d` à la racine — web, backend, PostgreSQL, Redis, Meilisearch, MinIO, Mailpit (réception d'emails de test). Le frontend peut tourner en mode mock sans backend.
- Ports usuels : web 5173 (proxy `/api`, `/health`), backend 3000 (3000/3004 selon configuration locale — le proxy du dépôt a été ajusté à 3004 dans les modifications non commitées en cours).

## Intégration continue (CONFIRMÉ)

Un modèle factorisé (depuis la PR #230) garantit **une seule source** pour l'environnement et les services :

- `.github/actions/setup-node-deps` (`setup-node` + `npm ci` + cache) ; `checkout` en première étape obligatoire des jobs ;
- `.github/actions/start-services` : `docker compose -f backend/docker-compose.ci.yml up -d --wait` (postgres, redis, meilisearch, `adobe/s3mock`) + chargement de `backend/.env.ci` ;
- workflows : `ci.yml` (backend : lint, typecheck+build, unitaires, intégration, couverture 80 %), `web-ci.yml` (typecheck+build, E2E Playwright sur backend **buildé**), `domain-validation.yml` ;
- **Node 22 partout** en CI ; seuil de couverture dans `backend/vitest.config.ts`.

## Production (PARTIELLEMENT CONFIRMÉ)

- `deploy.yml` : build d'images GHCR + smoke test + déploiement ; la production se fait en `workflow_dispatch` uniquement (déclenchement manuel).
- Build backend : `scripts/build.mjs` → `dist/` ; migrations prod via `node dist/migrate.js`.
- Le détail de l'hébergement de production (où tournent PostgreSQL/Redis/Meilisearch/MinIO, sauvegardes, supervision) **n'est pas établi par le dépôt** et ne doit pas être inventé — voir les décisions V-04/V-19 et `09-LAUNCH-READINESS.md` (dossier 06).

## Variables d'environnement

Config validée par Zod au démarrage (`backend/src/config/env.ts`, modèle `backend/.env.example`) : une variable manquante arrête le processus. En CI, `backend/.env.ci` est la source unique — toute nouvelle variable de test s'y ajoute, pas dans les workflows. Le frontend n'expose que les variables préfixées `VITE_`.
