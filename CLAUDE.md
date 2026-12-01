# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Vue d'ensemble

My Culture Match : réseau social interculturel (traditions, tribus, connexions, Love/Friendship, messagerie). Monorepo sans workspace npm — chaque sous-projet a son propre `package.json` / `node_modules` :

- `backend/` — API Hono + socket.io + workers BullMQ (Node ≥ 20, ESM, TypeScript)
- `myculturematch-web/` — front Vite + React 19 + Tailwind 4 (export AI Studio ; alias `@` = racine du projet web, pas `src/`)
- `docs/` (algos de reco, relationship memory, chat, audit 360) et `backend/docs/` (architecture, ADR, sécurité, API) — **source de vérité des specs**. `stack.md` et les `*PROMPT*.md` / `SKILL*.md` à la racine sont des prompts/specs de travail, pas du code ; `loop/` est un kit d'audit en boucle (ne pas modifier : lire `loop/00-LISEZ-MOI.md`). Docs rédigées en français.

## Commandes

Racine (lance backend + web en parallèle, après `npm install` à la racine **et** dans chaque sous-projet) :
```powershell
npm run dev
```

Backend (`cd backend`) :
```powershell
npm run dev                # tsx watch src/index.ts (port 3000)
npm run typecheck          # tsc --noEmit
npm run lint               # eslint src
npm test                   # vitest : tests/unit + tests/integration
npm run test:unit          # tests/unit seulement
npm run test:integration   # tests/integration (nécessite Postgres, Redis, etc. — cf. docker compose)
npx vitest run tests/integration/posts.test.ts          # un seul fichier
npx vitest run -t "nom du test"                          # un seul test
npm run migrate:generate   # drizzle-kit generate (depuis schema.ts)
npm run migrate            # drizzle-kit migrate
npm run build              # scripts/build.mjs -> dist/ ; migrate:prod = node dist/migrate.js
```
Note : `src/modules/consent/consent.policy.test.ts` est colocalisé dans `src/` donc **non couvert** par les `include` vitest (`tests/**` uniquement).

Web (`cd myculturematch-web`) : `npm run dev` (port 5173, proxy `/api` et `/health` → `localhost:3000`), `npm run lint` (= `tsc --noEmit`), `npm run test:e2e` (Playwright, `e2e/`).

Stack complète : `docker compose up -d` à la racine (web + backend + Postgres, Redis, Meilisearch, MinIO, Mailpit). Le front tourne en mock si `VITE_USE_MOCK` ≠ `false`.

### CI (`.github/workflows/` + `.github/actions/`)

Modèle factorisé depuis la PR #230 — **une seule source** pour l'env et les services :

- `.github/actions/setup-node-deps` — `setup-node` + `npm ci` + cache, paramétré par `working-directory`, `lockfile`, `node-version`.
  ⚠️ **`actions/checkout@v4` doit rester la 1ʳᵉ étape de chaque job** : GitHub résout le chemin d'une action locale (`uses: ./.github/actions/...`) *avant* d'exécuter ses steps, donc un checkout interne arrive trop tard.
- `.github/actions/start-services` — `docker compose -f backend/docker-compose.ci.yml up -d --wait` puis charge `backend/.env.ci` dans `$GITHUB_ENV`.
- `backend/docker-compose.ci.yml` — source unique des 4 services de test (postgres, redis, meilisearch, `adobe/s3mock`).
- `backend/.env.ci` — source unique des variables CI (valeurs factices, non secrètes). **Toute nouvelle variable d'env de test se met ici**, pas dans les workflows.

Workflows : `ci.yml` (backend : lint, typecheck+build, unit, intégration, couverture 80 %), `web-ci.yml` (typecheck+build, E2E Playwright), `people-nearby-validation.yml` et `trust-safety-validation.yml` (validation ciblée), `deploy.yml` (build GHCR + smoke + déploiement ; prod en `workflow_dispatch` uniquement).

Règles :
- **Node 22 partout** (valeur par défaut du composite `setup-node-deps`). Le backend est passé de 20 à 22 après correction du chargement `drizzle-kit` (CI-4) ; ne revenir à 20 qu'en cas de régression d'un binaire natif (`sharp`, `esbuild`).
- L'E2E démarre le backend **buildé** (`npm run build` → `node dist/index.js`), pas `tsx watch`.
- Le seuil de couverture (80 % `statements`) vit dans `backend/vitest.config.ts`, pas en argument CLI.
- `drizzle-kit` charge `drizzle.config.ts` en ESM : ce fichier doit rester **autonome** (ne pas importer `src/config/env.ts`).

## Architecture backend

- **Entrée** : `src/index.ts` démarre tout dans un seul process — init Sentry/métriques, bucket MinIO, **tous les workers BullMQ** (email, counters flush, modération, culture-engine, embedding, média, search, feed fanout, crons), serveur Hono, puis socket.io sur le même serveur HTTP (adapter Redis). Un nouveau worker/queue doit être enregistré ici (start + close dans `shutdown` + liste des queues pour les métriques).
- **App** : `src/app.ts` `createApp()` monte les routes ; REST uniquement, préfixe `/api`, erreurs au format `{ error: { code, message } }`. Beaucoup de modules sont montés sur `/api` nu (messages, connections, love, safety…), les chemins réels sont dans chaque `*.routes.ts`.
- **Modules** `src/modules/<domaine>/` : convention `*.routes.ts` (Hono + `@hono/zod-validator`), `*.schemas.ts` (Zod), `*.service.ts` (logique + Drizzle), `*.queue.ts` (BullMQ). Auth via `auth/require-auth.ts` / `require-admin.ts` (auth maison : OTP, OAuth Google/Apple, sessions Redis, JWT `jose` — pas Better Auth malgré `stack.md`).
- **Infra** `src/infrastructure/` : database (Drizzle + `postgres`, `schema.ts` unique), redis, meilisearch, minio, websocket, monitoring (Sentry, Prometheus, Better Stack). Config validée par Zod dans `src/config/env.ts` (crash au démarrage si var manquante ; modèle : `backend/.env.example`).
- **Moteurs algorithmiques** : `culture-engine/` (vecteurs profil/post, scoring, embeddings, batch nightly), `feed/` (fanout push Redis ZSET + compteurs Redis flushés vers PG), `love/`, `relationship-memory/`, `temporal-messages/`, `moderation/`, `safety/` + `consent/` (trust & safety). Détails dans `docs/` et `backend/docs/algorithms/`.

Pièges :
- **Migrations** : `drizzle/` contient des `.sql` jusqu'à `0019_*` mais les snapshots `meta/` s'arrêtent à `0010`. Les migrations récentes sont écrites à la main (le journal `_journal.json` les référence). `drizzle-kit generate` part d'un snapshot obsolète : vérifier le SQL généré avant de l'appliquer. `people-nearby-*.sql` sont des scripts hors journal.
- `src/app.ts` est très compact (plusieurs instructions par ligne) ; respecter la structure existante en l'éditant.
- Tests `tests/integration/*` supposent des services réels (Postgres/Redis/…) accessibles via les env de la CI.

## Architecture web

- `src/services/*.ts` = couche d'appel REST (un fichier par domaine, base `api.ts`, token dans `auth.token.ts`) ; `src/hooks/use*.ts` = React Query par-dessus ; état global Zustand dans `src/stores/` (`useAppStore`, `useUIStore`, `useConnectionsStore`).
- **Pas de react-router** : mini-routeur History API dans `src/lib/router.ts`, synchronisé avec les stores (`/totem/:id`, `/tribu/:id`, …). Nouvelle vue = ajouter l'onglet dans `TAB_SEGMENTS` + le rendu dans `App.tsx`.
- Les chemins attendus du contrat API sont dérivés des services front ; garder services front et routes backend alignés.
- Temps réel via `socket.io-client` ; clé Gemini (`GEMINI_API_KEY`) exposée via `envPrefix` dans `vite.config.ts`.

## Rythme de commits (demande utilisateur)

- **Chaque correction = un micro-commit dédié, poussé immédiatement** (`git add <fichiers touchés> && git commit -m "fix(...): ..." && git push`).
- Ne pas regrouper plusieurs corrections distinctes dans un seul commit : l'utilisateur veut pouvoir se retrouver dans l'historique, même avec des dizaines ou des centaines de micro-commits.
- Un changement de design et un changement de comportement sont deux commits séparés.
- Toujours laisser les fichiers modifiés par d'autres lanes/workers intacts et non commités.

## Interface copiable (demande utilisateur)

- **Aucun texte du site ne doit être bloqué à la sélection** : pas de `select-none`, pas de `user-select: none` dans le web. Sidebar, page centrale, profil, nav, paramètres, Love, Home, Explore : tout doit être sélectionnable et copiable au curseur.
- Les décorations (avatars, icônes) peuvent rester non sélectionnables, mais jamais un libellé ou un contenu textuel.
