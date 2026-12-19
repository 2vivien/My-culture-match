# Registre des sources

## Objectif

Permettre de retrouver les preuves utilisées pour construire la documentation de référence : code, configuration, documentation interne et documents publics. Chaque affirmation des dossiers 01–07 doit pouvoir être rattachée à une source ci-dessous ou à une référence `fichier:ligne` citée dans le texte.

## Code backend (`backend/src/`)

| Domaine | Emplacement | Sert à établir |
|---|---|---|
| Point d'entrée, files, workers | `backend/src/index.ts`, `app.ts` | Architecture monoprocessus, queues BullMQ enregistrées (`email`, `moderation.scan`, `culture-engine.*`, `media.process`, `search.index`, `feed.fanout`, `community.quality`) |
| Authentification / sessions | `modules/auth/` (`session.service.ts` : révocation) | OTP email, OAuth Google/Apple, sessions Redis/JWT `jose` |
| Consentement | `modules/consent/` (`consent.policy.ts`, `consent.love.ts`…) | Matrice de visibilité, Love vs Follow, enforcement serveur |
| Love | `modules/love/` (`love.rules.ts` `LOVE_MIN_AGE=18`, admissibilité, swipe) | Gate 18+, matchs |
| Âge général | `shared/utils/age.ts` (`MIN_AGE=16`), `modules/onboarding/` | Seuil 16 ans front+back |
| Safety / reports / appels | `modules/safety/`, `modules/reports/`, `modules/admin/` | Blocage, mute, signalements, recours, ban codés |
| Tribus | `modules/tribes/` (`tribes.routes.ts`, `tribes.sanctions.*`) | Rôles owner/modérateur/membre, règles par tribu, sanctions internes |
| Compte : export/suppression | `modules/users/account.service.ts`, `account.export.ts`, `account-cleanup.queue.ts` | Export 10 000 lignes, suppression BD+Redis+Meilisearch+MinIO asynchrone |
| Mémoire relationnelle / IA | `modules/relationship-memory/relationship-memory.v2.ts` | Phases, thèmes, embeddings (local `hash-96` par défaut ; externe si env) |
| Culture engine | `modules/culture-engine/`, files `culture-engine.batch/embedding` | Scoring culturel, batch nocturne |
| Feed / recherche | `modules/feed/`, `modules/search/` | Fanout Redis ZSET, index Meilisearch |
| Médias / uploads | `modules/uploads/uploads.service.ts`, `modules/media/` | URL présignées MinIO, formats acceptés |
| Email | `modules/email/email.queue.ts` | Intégration API Brevo (envoi transactionnel) |
| Modération | `modules/moderation/moderation.queue.ts` (`moderation.scan` + DLQ) | File de scan de contenus |
| Localisation | `modules/location/`, `modules/geo/` | Partage opt-in, précision, liens de partage révocables |
| Schéma de données | `infrastructure/database/schema.ts` (Drizzle unique) | Modèle PostgreSQL complet |
| Validation d'environnement | `backend/src/config/env.ts` (Zod, crash si variable manquante) | Variables requises ; modèle `backend/.env.example` |

## Frontend (`myculturematch-web/src/`)

| Domaine | Emplacement | Sert à établir |
|---|---|---|
| Routeur SPA | `lib/router.ts` | URLs History API, segments publics documentaires, garde visiteur |
| Application | `App.tsx` | Composition des pages, garde auth, page publique de partage |
| Documents publics | `pages/DocsPage.tsx`, `components/docs/{DocsSections,MarkdownLegal}.tsx` | Rendu des 6 sections documentaires |
| Contenus juridiques | `content/legal/{conditions,privacy-policy,community-guidelines}.md` | Textes publics (brouillons avancés P4) |
| Onboarding / âges | `lib/onboarding.schemas.ts:85`, `components/onboarding/steps/StepBirthdate.tsx` | Seuil 16 ans côté interface |
| Services API | `services/*.ts` (un fichier par domaine) | Couche REST front, alignement des contrats |
| État | `stores/useAppStore.ts`, `useUIStore.ts` (Zustand) | `activeTab`, `docsSection`, thème |

## Configuration et infrastructure

| Source | Sert à établir |
|---|---|
| `docker-compose.yml` (racine), `backend/docker-compose.ci.yml` | Services : web, backend, PostgreSQL, Redis, Meilisearch, MinIO, Mailpit (dev) ; postgres/redis/meilisearch/s3mock (CI) |
| `.github/workflows/{ci,web-ci,deploy,domain-validation}.yml`, `.github/actions/*` | Chaîne CI (lint, typecheck, build, tests, couverture 80 %), déploiement GHCR (prod en `workflow_dispatch`) |
| `backend/.env.ci` | Source unique des variables d'environnement de test |
| `myculturematch-web/playwright.config.ts`, `e2e/` | Tests E2E navigateur ; `e2e/docs.spec.ts` pour la documentation publique |

## Documentation interne du dépôt (`docs/`)

Sources historiques citées sans les recopier : `ARCHITECTURE.md`, `CONSENT_TRUST_SAFETY.md`, `LEGAL_PRIVACY_GOVERNANCE.md`, `PRIVACY_VISIBILITY_CONTROLS.md`, `TRUST_SAFETY_FOUNDATION.md`, `SECURITY_AUDIT_CHECKLIST.md`, `PRODUCTION_READINESS.md`, `LAUNCH_STRATEGY.md`, `BETA_LAUNCH_GATE.md`, plans d'algorithmes (`FEED_RANKING_ALGORITHM.md`, `EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md`, `LOVE_CONVERSATIONAL_MATCHMAKING.md`, `RELATIONSHIP_MEMORY_*.md`), audits datés (`AUDIT_*_2026-11-30.md`), `MONETIZATION_PLAN.md`, `ROADMAP.md`, `BACKLOG_USER_STORIES.md`. Leur ancienneté et leur caractère prévisionnel doivent être lus avec prudence : le code fait foi en cas de divergence.

## Documents publics et de recherche juridique

| Source | Statut |
|---|---|
| `content/legal/conditions.md` (`/conditions`) | CGU — brouillon avancé P4, marqueurs conservés |
| `content/legal/privacy-policy.md` (`/confidentialite`) | Privacy Policy — brouillon avancé P4, marqueurs conservés |
| `content/legal/community-guidelines.md` (`/regles`) | Community Guidelines — brouillon P2, marqueurs conservés |
| `docs/legal-research/FINAL_DOCUMENTATION_AUDIT.md` | Audit P4 des affirmations (statuts et preuves) |
| `docs/legal-research/DECISIONS_ATTENDUES.md` | Décisions juridiques/métier en attente |
| Sauvegarde externe horodatée (ZIP, hors dépôt) | Intégrité des fichiers de la mission documentaire au moment de la sauvegarde |
