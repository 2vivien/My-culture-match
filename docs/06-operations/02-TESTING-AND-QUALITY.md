# Tests et qualité

## Objectif

Décrire la pyramide de tests réellement présente, ses seuils, et l'état courant mesuré pendant les audits.

## Pyramide (CONFIRMÉ)

| Niveau | Outil | Périmètre | Seuil |
|---|---|---|---|
| Unitaires backend | Vitest (`backend/tests/unit`) | Logique pure (dont politique de consentement colocalisée — **non couverte** par les `include` Vitest : signalé dans `CLAUDE.md`) | — |
| Intégration backend | Vitest (`backend/tests/integration`) | Services réels (PostgreSQL, Redis, Meilisearch, S3 mock) via `docker-compose.ci.yml` | **Couverture statements 80 %** dans `vitest.config.ts`, exigée en CI |
| Frontend | `tsc --noEmit` (script `lint`) + build Vite | Typecheck complet du web | Le build passe ; le typecheck échoue sur **10 erreurs préexistantes** (ci-dessous) |
| E2E web | Playwright (`myculturematch-web/e2e/`) | Parcours navigateur sur backend **buildé** (pas `tsx watch`) | Suite documentation publique verte en visiteur (10/10) |

CI : `ci.yml` (backend complet), `web-ci.yml` (build + E2E), validations ciblées (`domain-validation.yml`). Node 22 partout en CI.

## État mesuré pendant les audits documentaires

- **10 erreurs TypeScript préexistantes** dans le frontend, hors documentation : `ActiveChatColumn.tsx`, `TribuSelector.tsx`/`CreatePostView.tsx` (prop `locked` absente), `NotificationItemView.tsx` (comparaisons de types sans recouvrement), `SidebarFooter.tsx:16` (type `BrandMarkIcon`), `PeopleNearbyMapV2.tsx` (`lng`), `ProfilePage.tsx` (type d'onglet), `ui/button.tsx` (animation Framer Motion). Aucune introduite par les missions documentaires.
- **Build** de production : vert (web et backend).
- **E2E documentation** : 10/10 en visiteur (6 routes publiques dont `/regles`, marqueurs visibles, onglets SPA, responsive mobile). Les cas connectés exigent un backend démarré avec ses services.

## Vigilance

- Le test colocalisé `consent.policy.test.ts` est **hors périmètre** des `include` Vitest : à intégrer ou à déplacer pour que la couverture du consentement soit réelle.
- Les migrations manuscrites (snapshots arrêtés à 0010) exigent une relecture systématique du SQL généré — risque qualité documenté dans `CLAUDE.md`.
- Un `tsc` vert est un **préalable de release** recommandé (décision V-20).
