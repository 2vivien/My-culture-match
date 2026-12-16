# Déploiement et environnements

## Objectif

Distinguer ce que le dépôt démontre (CI, builds, déploiement automatisé) de ce qui reste à établir pour l'exploitation en production.

## Environnements

| Environnement | État | Preuve |
|---|---|---|
| **Développement local** | CONFIRMÉ | `docker compose up -d` (web, backend, PostgreSQL, Redis, Meilisearch, MinIO, Mailpit) ; frontend en mode mock possible ; backend `tsx watch` (port 3000) |
| **Intégration continue** | CONFIRMÉ | Workflows factorisés : services CI (`backend/docker-compose.ci.yml` : postgres, redis, meilisearch, s3mock), env unique `backend/.env.ci`, Node 22, couverture backend 80 % (`vitest.config.ts`), E2E web sur backend **buildé** |
| **Production** | PARTIELLEMENT CONFIRMÉ | `deploy.yml` : build d'images GHCR + smoke test + déploiement, **prod uniquement en `workflow_dispatch`** ; hébergement concret et sauvegardes non documentés dans le dépôt |

## Builds

- Backend : `npm run build` (`scripts/build.mjs` → `dist/`) ; migrations prod : `node dist/migrate.js`.
- Frontend : `vite build` (utilisé aussi par les E2E).
- Migrations : attention au piège documenté — snapshots Drizzle arrêtés à `0010`, SQL manuscrits jusqu'à `0019` : relire tout SQL généré avant application.

## Configuration

- Backend : `backend/src/config/env.ts` valide par Zod au démarrage (échec franc si variable manquante) ; modèle `backend/.env.example`.
- CI : `backend/.env.ci` (données factices) — toute nouvelle variable de test s'y ajoute.
- Frontend : seules les variables préfixées `VITE_` sont exposées au navigateur ; les clés IA restent côté backend.
- Les variables partagées de la racine du monorepo sont lues par Vite via `envDir`.

## Ce qui n'est pas établi (à ne pas inventer)

- L'hébergeur de production, les régions, les sauvegardes et leur restauration, la supervision effective (Sentry est intégré au code — activation à confirmer), les fenêtres de maintenance, les procédures d'incident formalisées. Voir `06-operations/` pour l'état opérationnel honnête et le registre des risques.
- La présence d'un pipeline ne vaut pas procédure d'exploitation éprouvée : c'est précisément l'écart que les dossiers 06 et le registre de readiness documentent.
