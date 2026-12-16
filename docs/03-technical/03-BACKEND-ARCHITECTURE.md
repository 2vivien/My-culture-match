# Architecture backend

## Objectif

Décrire le backend : point d'entrée, organisation modulaire, travailleurs asynchrones et conventions — tels qu'ils sont dans le code.

## Cadre général (CONFIRMÉ)

- **Hono + TypeScript (ESM, Node ≥ 20)** ; API REST préfixée `/api`, erreurs uniformes `{ error: { code, message } }` ; Socket.IO sur le même serveur HTTP avec adaptateur Redis.
- **36 modules** dans `backend/src/modules/<domaine>/` (admin, analytics, audit, auth, consent, culture-cards, culture-engine, email, events, explore, feed, follows, geo, health, location, love, media, messages, moderation, notifications, onboarding, places, posts, recommendation, relationship-memory, reports, safety, search, settings, stories, temporal-messages, translation, tribes, uploads, users, workers).
- **Convention par module** : `*.routes.ts` (Hono + validation Zod), `*.schemas.ts`, `*.service.ts` (logique + Drizzle), `*.queue.ts` (BullMQ). Beaucoup de modules sont montés sur `/api` nu : les chemins réels vivent dans chaque fichier de routes.
- **Entrée unique** `src/index.ts` : observabilité, bucket MinIO, démarrage de tous les workers, files pour métriques, arrêt propre coordonné.

## Travaux asynchrones (files BullMQ vérifiées)

`email`, `moderation.scan` (+ DLQ), `culture-engine.batch`, `culture-engine.embedding`, `media.process`, `search.index`, `feed.fanout`, `community.quality` — plus les crons/flushs documentés (compteurs Redis → PostgreSQL). Effet produit : de nombreux effets sont **différés** (index de recherche, fanout de fil, nettoyage médias, emails, batch culturel nocturne).

## Authentification maison (CONFIRMÉ)

Pas de Better Auth malgré d'anciennes notes : OTP email, OAuth Google/Apple, sessions Redis, JWT `jose` (`modules/auth/`). Gardes `requireAuth` / `requireAdmin` selon les routes.

## Moteurs

- `culture-engine/` : vecteurs profil/publication, scoring, embeddings, batch.
- `feed/` : fanout Redis + compteurs flushés.
- `relationship-memory/` : analyse des conversations (v2 : phases, thèmes, vecteurs).
- `consent/` + `safety/` + `moderation/` : la couche confiance (matrice de consentement appliquée serveur, blocage, signalements, appels).

## Pièges documentés dans le dépôt

- **Migrations** : SQL manuscrits au-delà des snapshots (`meta/` arrêté à 0010) — vérifier tout SQL généré.
- `drizzle.config.ts` doit rester autonome (il ne doit pas importer la config applicative Zod).
- Configuration validée par Zod au démarrage (`src/config/env.ts`) : une variable manquante fait échouer le boot plutôt que dégrader silencieusement.

Détail stockage : `04-DATA-ARCHITECTURE.md` ; autorisation : `08-AUTHORIZATION-ARCHITECTURE.md`.
