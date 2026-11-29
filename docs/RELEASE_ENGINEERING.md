# Release engineering, CI/CD & disaster recovery (issue 23)

> Statut : fondations implémentées.

## Implémenté

- CI : lint, typecheck, build, tests unitaires, tests d'intégration, couverture (`.github/workflows/ci.yml`, `web-ci.yml`).
- Migrations validation : `npm run check:migrations` (cohérence journal/fichiers).
- Preview/staging : déploiement automatique sur `develop` (staging), production manuelle (`workflow_dispatch`).
- Health/readiness checks : `/health`, `/health/live`, `/health/ready`.
- Secrets management : validation Zod au démarrage (`src/config/env.ts`), `.env.example`.
- DB backup : Neon (PITR) ; backup manuel avant migration prod.
- Incident response : runbook dans `backend/docs/operations/deploy.md`.
- Dependency/security scanning : à automatiser (Dependabot/Snyk) — roadmap.

## Références

- `backend/docs/operations/deploy.md`
- `.github/workflows/deploy.yml`
- `docs/MIGRATIONS.md`
