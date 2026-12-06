# Plan de résolution P0 — exécution en lanes parallèles

> Statut : plan d'exécution, aucun code métier modifié.
> Date : 2026-12-06.
> Périmètre : fermeture du chantier « Follow/Following comme unique modèle social »,
> des P0 confidentialité associés, et de l'hygiène L0.
> Issue de pilotage : #324 (audit final), #322 (tests de non-régression).

## 1. Objectif

Découper le chantier P0 en **4 lanes indépendantes (A/B/C/D)** + une lane d'hygiène **L0**,
avec des **scopes fichiers disjoints** pour permettre le travail simultané en worktrees,
puis un ordre de merge reproductible et des gates CI identiques par lane.

Règles non négociables :

- **Follow / Following / Followers est l'unique source de vérité sociale.**
- **Love est intouchable** : aucun diff dans `backend/src/modules/love/**`, tables `love_*`
  et drapeaux `loveEnabled` / `loveProposalEnabled` / `loveLikeVisibility` / `isAdultForLove`.
- **Aucune compatibilité temporaire** avec Connection / Companion / Interested / Friendship
  (pas d'alias de route, pas de table miroir).
- **Pas de migration de données** : aucun utilisateur en production, suppression sèche.
- **1 commit = 1 correctif + ses tests.** Pas de commit « fourre-tout ».

## 2. État de départ vérifié

| Élément | État au 2026-12-06 |
|---|---|
| `origin/main` | `52f0a77` |
| Commits d'hygiène locaux | `fff1b88` (gitignore) + `b2b1e28` (untrack `.antigravitycli`) |
| Branche L0 | `chore/l0-hygiene` (2 commits, poussée) |
| PR L0 | **#325** — https://github.com/2vivien/My-culture-match/pull/325 |
| Diff L0 | `.gitignore` (+7), `.antigravitycli/98443918-….json` (−1) |
| Issues P0 ouvertes | 15 (voir §4) |
| PR Community en cours | **#241** (draft `fix/community-v2-polls-integrity`) |
| Worktrees P0 existants | `p0-feed-posts`, `p0-love-geo-follows`, `p0-messaging-attachments`, `p0-privacy-block` — **tous vides** (aucun commit au-delà de main) |

> Les 4 worktrees existants ne contiennent aucun travail. Ils peuvent être réutilisés
> (voir §6) ou supprimés avec `git worktree remove <path>` avant de créer ceux du plan.

## 3. Vue d'ensemble des lanes

| Lane | Thème | Branche | Worktree | Issues P0 | Milestone principal |
|---|---|---|---|---|---|
| **L0** | Hygiène repo | `chore/l0-hygiene` | n/a (PR #325) | — (prérequis) | M0 |
| **A** | Backend — suppression Connections & notifications | `lane/A-backend-core` | `worktrees-my-culture-match/lane-a-backend-core` | #307, #309, #316 | M1 |
| **B** | Backend — contrat Follow, consent, stories, Love guard | `lane/B-follow-relations` | `worktrees-my-culture-match/lane-b-follow-relations` | #308, #311, #312, #323 | M0/M2 |
| **C** | Données & confidentialité | `lane/C-data-privacy` | `worktrees-my-culture-match/lane-c-data-privacy` | #310, #319, #265, #275 | M0/M1 |
| **D** | Frontend Follow + nettoyage UI | `lane/D-web-follow` | `worktrees-my-culture-match/lane-d-web-follow` | #315, #317 | M1/M3 |
| **QA** | Non-régression & audit final | `qa/p0-follow-nonregression` | `worktrees-my-culture-match/qa-p0` | #322, #324 | M1/M4 |
| **Community** | PR existante, dernier merge | `fix/community-v2-polls-integrity` | n/a | — (PR #241) | M3 |

### Dépendances entre lanes

```
L0 (#325)
 ├─ B (contrat Follow + consent/stories)  ──┐
 │                                          ├─> C (DROP table/colonnes + privacy)
 ├─ A (suppression module Connections) ─────┘        │
 ├─ D (frontend Follow) ────────────────────────────┤
 └──────────────────────────────────────────────────┴─> QA (#322) ─> #324 ─> Community (#241)
```

- **B doit publier le contrat** (`mutualFollowIds`, `friendsOfFriendsIds`) avant que A ne
  remplace `getSuggestions()` dans `workers/crons.ts`.
- **C ne peut merger qu'après A et B** : on ne `DROP` la table `connections` qu'une fois
  tous ses lecteurs supprimés.
- **D est indépendante** (les endpoints Follow existent déjà) mais doit merger avant C
  pour que la disparition des champs `interestedCount` / `companionsCount` de l'API
  n'affiche pas `undefined` côté web.
- **Community (#241) en dernier**, après rebase sur `main` post-lanes.

## 4. Mapping issues → lanes → milestones

| Issue | Titre court | Lane | Milestone | Dépend de |
|---|---|---|---|---|
| #307 | Audit exhaustif dépendances Connection/Companion/Interested/Friendship | A | M0 | — |
| #309 | Supprimer le backend Connections et endpoints Friendship | A | M1 | #307, B (contrat) |
| #316 | Nettoyer les notifications des anciennes demandes Friendship | A | M1 | #307 |
| #308 | Follow/Following comme unique modèle social (contrat) | B | M0 | — |
| #311 | Remplacer Companion dans le module Consent | B | M0 | #308 |
| #312 | Remplacer Companion dans Stories | B | M1 | #308 |
| #323 | Vérifier l'isolation totale du système Love | B | M2 | #311, #312 |
| #310 | Supprimer les statuts/cpteurs Companion, Interested, Friendship | C | M1 | A, B, D |
| #319 | Nettoyer le schéma Drizzle et les migrations | C | M1 | #310 |
| #265 | Appliquer `profileVisibility` sur profils et contenus | C | M0 | — |
| #275 | Protéger les listes abonnés/abonnements (privé + blocages) | C | M0 | — |
| #315 | Refaire l'état relationnel des profils avec Follow | D | M1 | — |
| #317 | Supprimer composants/pages/hooks/stores Connections | D | M1 | — |
| #322 | Tests de non-régression Follow/Following | QA | M1 | A, B, C, D |
| #324 | Audit final : aucune référence fonctionnelle | QA | M4 | #322 |

### Jalons

| Milestone | Deadline | Contenu attendu |
|---|---|---|
| **M0** — Sécurité & confidentialité | 2026-12-13 | L0 mergée, #265, #275, #307, #308, #311 |
| **M1** — Production readiness | 2026-12-27 | #309, #310, #312, #315, #316, #317, #319, #322 |
| **M2** — Love & Friend-Maps | 2027-01-10 | #323 (rapport d'isolation Love signé) |
| **M3** — Communauté | 2027-01-24 | PR #241 mergée après rebase |
| **M4** — Lancement beta (gate) | 2027-02-07 | #324 signé, toutes les cases cochées avec hashes |

## 5. Scopes fichiers disjoints (contrat de lane)

> Toute lane qui a besoin de modifier un fichier hors de son scope **ouvre une issue de
> coordination** au lieu d'éditer le fichier. Un reviewer vérifie ce point en premier.

### Lane A — Backend core cleanup

```
backend/src/modules/connections/**            (suppression complète)
backend/src/modules/notifications/**
backend/src/app.ts                            (retrait import + montage)
backend/src/workers/crons.ts                  (retrait getSuggestions)
backend/tests/integration/social.test.ts
backend/tests/integration/notifications.test.ts
backend/tests/unit/workers/crons.test.ts
```
Interdit : `schema.ts`, `drizzle/**`, `modules/consent/**`, `modules/stories/**`, `modules/users/**`.

### Lane B — Contrat Follow & relations

```
backend/src/modules/follows/social-relations.ts   (nouveau : mutualFollowIds, fofIds)
backend/src/modules/consent/**
backend/src/modules/stories/**
backend/src/modules/location/location.service.ts   (1 seul point : délégation au helper)
backend/tests/unit/consent/**
backend/tests/integration/consent*.test.ts
backend/tests/integration/stories.test.ts
```
Interdit : `modules/connections/**`, `schema.ts`, `drizzle/**`, `modules/users/**`,
`modules/love/**` (lecture seule, vérification uniquement).

### Lane C — Données & confidentialité

```
backend/src/infrastructure/database/schema.ts
backend/drizzle/**                                (nouvelle migration + _journal.json)
backend/src/modules/users/users.service.ts
backend/src/modules/users/users.routes.ts
backend/src/modules/follows/follows.routes.ts
backend/src/shared/constants/enums.ts
backend/tests/unit/users/**
backend/tests/integration/privacy*.test.ts
backend/tests/integration/users*.test.ts
backend/tests/integration/follows*.test.ts
```
Interdit : `modules/consent/**`, `modules/stories/**`, `modules/connections/**`.

### Lane D — Frontend

```
myculturematch-web/src/App.tsx
myculturematch-web/src/components/connections/**   (sauf PeopleNearbyMapV2 RSVP, voir note)
myculturematch-web/src/components/explore/ExploreConnectionsTab.tsx
myculturematch-web/src/hooks/useConnections.ts
myculturematch-web/src/hooks/useConnectionsData.ts
myculturematch-web/src/hooks/useProfile.ts
myculturematch-web/src/stores/useConnectionsStore.ts
myculturematch-web/src/stores/useAppStore.ts
myculturematch-web/src/services/connectionsService.ts
myculturematch-web/src/services/requestsService.ts
myculturematch-web/src/types/user.ts
myculturematch-web/src/components/profile/tabs/AboutTab.tsx
myculturematch-web/src/components/settings/rows/ConnectionRow.tsx
myculturematch-web/e2e/**                            (sélecteurs obsolètes)
```
**Exception protégée** : `components/connections/PeopleNearbyMapV2.tsx` contient la logique
RSVP événements `interested` → conserver le composant (le déplacer si besoin) et ne jamais
supprimer son code RSVP. `LocationAudienceSection.tsx` doit être rebranché sur Follow, pas supprimé.

### QA transverse

```
backend/tests/integration/legacy-routes-404.test.ts   (nouveau)
backend/tests/integration/follows-nonregression.test.ts (nouveau)
backend/tests/unit/**                                  (uniquement tests Follow)
docs/REPORT_P0_FOLLOW_AUDIT.md                         (nouveau, checklist #324)
```

## 6. Setup des worktrees et commandes dev

Depuis le repo principal (`C:\Users\PC\Music\My-culture-match`), après merge de L0 :

```powershell
git fetch origin
git worktree add ..\worktrees-my-culture-match\lane-a-backend-core -b lane/A-backend-core origin/main
git worktree add ..\worktrees-my-culture-match\lane-b-follow-relations -b lane/B-follow-relations origin/main
git worktree add ..\worktrees-my-culture-match\lane-c-data-privacy   -b lane/C-data-privacy   origin/main
git worktree add ..\worktrees-my-culture-match\lane-d-web-follow     -b lane/D-web-follow     origin/main
```

Réutilisation possible des worktrees existants (actuellement vides) :

```powershell
# Exemple : réutiliser p0-privacy-block pour la lane C
git worktree remove C:\Users\PC\Music\worktrees-my-culture-match\p0-privacy-block
git worktree add C:\Users\PC\Music\worktrees-my-culture-match\p0-privacy-block -b lane/C-data-privacy origin/main
```

### Installation & environnement (par worktree)

```powershell
# Dépendances
npm install --prefix backend
npm install --prefix myculturematch-web

# Variables d'environnement (jamais commitées)
Copy-Item C:\Users\PC\Music\My-culture-match\.env .env
Copy-Item myculturematch-web\.env.example myculturematch-web\.env.local
# backend/.env optionnel (override) : copier backend\.env.example si le .env racine manque
```

Le backend charge d'abord `<racine>/.env` puis `backend/.env` (override).
Vite charge `myculturematch-web/.env.local`.

### Ports par lane (éviter les collisions)

| Lane | `PORT` backend | Web Vite | `VITE_API_URL` |
|---|---|---|---|
| A | 3001 | 5174 | `http://localhost:3001` |
| B | 3002 | 5175 | `http://localhost:3002` |
| C | 3003 | 5176 | `http://localhost:3003` |
| D | 3004 | 5177 | `http://localhost:3004` |

Modifier `PORT` dans le `.env` du worktree et `VITE_API_URL` dans `myculturematch-web/.env.local`.
Le web se lance avec `npm run dev --prefix myculturematch-web -- --port=517x`.

### Base de données

Postgres/Redis sont partagés via `docker compose up -d`. **La lane C ne doit pas appliquer
sa migration destructive sur la base partagée.** Utiliser une base dédiée :

```powershell
docker compose exec postgres createdb -U <user> mcm_lane_c
# puis dans le .env de la lane C :
# DATABASE_URL=postgres://<user>:<pass>@localhost:5432/mcm_lane_c
```

### Commandes de validation

```powershell
# Backend
npm run typecheck --prefix backend
npm run lint --prefix backend
npm run test:unit --prefix backend
npm run test:integration --prefix backend     # nécessite Docker (Postgres/Redis)
npm run check:migrations --prefix backend     # lane C uniquement

# Web
npm run lint --prefix myculturematch-web      # tsc --noEmit
npm run build --prefix myculturematch-web
npm run test:e2e --prefix myculturematch-web  # Playwright

# Racine
npm run typecheck
npm run test
npm run docs:check
```

## 7. Protocole de commits atomiques

Format :

```
<type>(<scope>): <impératif court>

<pourquoi + comportement attendu>

Refs #<issue>
```

Règles :

1. **1 commit = 1 fix ou 1 suppression cohérente + ses tests.** Un commit qui touche
   code + schéma + migration est interdit (sauf migration C, qui reste un commit dédié).
2. Types autorisés : `fix`, `refactor`, `test`, `chore`, `docs`, `feat` (uniquement si
   nouvelle capacité Follow manquante).
3. Scopes : `connections`, `follows`, `consent`, `stories`, `notifications`, `users`,
   `privacy`, `db`, `web`, `e2e`.
4. Chaque commit doit passer `typecheck` + tests unitaires de son périmètre.
5. **Test rouge d'abord** pour #265/#275/#322 : commit `test(...)` reproduisant le bug,
   puis commit `fix(...)`.
6. Rebase sur `origin/main` avant ouverture de PR ; pas de merge commit dans les lanes.
7. Jamais de `.env`, `dump.rdb`, `.antigravitycli/`, `node_modules` dans un commit.

Exemples attendus :

```
chore(repo): ignore local tooling dirs and dump.rdb            (L0, déjà fait)
fix(privacy): enforce profileVisibility on GET /api/users/:id  (C, #265)
test(privacy): cover private follow lists with blocks          (C, #275)
refactor(follows): extract mutualFollowIds helper              (B, #308)
refactor(connections): delete Friendship routes and module     (A, #309)
test(e2e): assert no Connections screen is reachable           (D, #317)
```

## 8. Revue de code et gates CI

### Revue obligatoire

| Type de PR | Reviewers | Points contrôlés |
|---|---|---|
| Lane A | 1 backend | aucun import mort, routes 404, notifications Follow intactes |
| Lane B | 1 backend + 1 security | aucun diff Love, sémantique ami = follow mutuel ACCEPTED |
| Lane C | **2** (dont 1 backend/data) | migration réversible en dev, DROP sûr, tests privacy/IDOR |
| Lane D | 1 frontend | aucun appel `/api/connections`, RSVP carte conservé |
| QA | 1 backend + 1 lead | checklist #324 avec hashes, rapport d'audit |
| Community #241 | 1 maintainer | rebase post-lanes, pas de régression social |

Aucune PR ne peut merger sans **CI verte** et **au moins 1 approval**.

### Checks CI à valider (tous obligatoires)

Backend (`ci.yml`) :

- [ ] Lint ESLint
- [ ] Typecheck + Build (`tsc --noEmit`, `npm run build`)
- [ ] Tests unitaires Vitest (873 tests, 3 exclusions Redis)
- [ ] Tests d'intégration (services Docker)
- [ ] Couverture ≥ 80 %

Web (`web-ci.yml`) :

- [ ] Typecheck + Build Vite
- [ ] E2E Playwright (backend + DB migrée + fixtures)

Documentation :

- [ ] `npm run docs:check` (liens)

### Gates par lane

| Gate | A | B | C | D | QA |
|---|---|---|---|---|---|
| `typecheck` backend | ✅ | ✅ | ✅ | — | ✅ |
| `lint` backend | ✅ | ✅ | ✅ | — | ✅ |
| unit backend | ✅ | ✅ | ✅ | — | ✅ |
| intégration backend | ✅ | ✅ | ✅ | — | ✅ |
| `check:migrations` | — | — | ✅ | — | — |
| lint + build web | — | — | — | ✅ | ✅ |
| e2e Playwright | — | — | — | ✅ | ✅ |
| diff Love vide | — | ✅ | — | — | ✅ |

## 9. Ordre de merge

1. **L0 — PR #325** (hygiène) : premier merge, débloque les worktrees propres.
2. **B — contrat Follow** (#308) puis #311/#312 : socle sémantique, aucun breaking.
3. **A — suppression Connections** (#307, #309, #316) : rebase sur B, remplace
   `getSuggestions`, supprime routes/module/notifications Friendship.
4. **D — frontend Follow** (#315, #317) : rebase sur main, supprime les écrans et compteurs.
5. **C — données & privacy** (#310, #319, #265, #275) : dernier lane backend, applique les
   `DROP` et les contrôles de visibilité. Merge après A, B, D.
6. **QA — #322** : tests de non-régression sur `main` consolidé ; corrections éventuelles
   en commits `test(...)`/`fix(...)` dédiés.
7. **#324 — audit final** : rapport signé, checklist des issues avec hashes.
8. **Community — PR #241** : rebase sur `main`, CI verte, merge en dernier si le cycle
   Community touche encore les relations sociales.

En cas de conflit : **ne pas résoudre dans la lane C** ; rebaser la lane concernée sur
`main` et déplacer la résolution dans un commit dédié de la lane propriétaire du fichier.

## 10. Checklists PR par lane

### L0 — Hygiène (#325)

- [x] 2 commits seulement (gitignore + untrack)
- [x] Aucun code métier
- [x] Diff limité à `.gitignore` et au fichier local supprimé
- [ ] CI verte

### Lane A — Backend core (#307, #309, #316)

- [ ] Matrice #307 `fichier:ligne → décision` attachée à la PR
- [ ] `backend/src/modules/connections/` supprimé, plus aucun import dans `app.ts`
- [ ] `workers/crons.ts` n'importe plus `getSuggestions`
- [ ] `/api/connections/*` et `/api/requests/*` répondent 404 (test dédié)
- [ ] Notifications `follow_request` toujours actionnables ; `request` Friendship supprimé
- [ ] `typecheck`, `lint`, unit + intégration verts
- [ ] Aucun diff hors scope (§5)

### Lane B — Contrat Follow (#308, #311, #312, #323)

- [ ] Helper `mutualFollowIds` / `friendsOfFriendsIds` exporté et testé
- [ ] Aucune lecture de `schema.connections` dans `consent/` et `stories/`
- [ ] `friendshipEnabled` supprimé ou redéfini explicitement (décision documentée)
- [ ] Tests consent : bloqué, privé, ami, ami d'ami, nearby
- [ ] Tests Stories : audience = follow mutuel ACCEPTED − blocages
- [ ] **`git diff origin/main -- backend/src/modules/love/` vide**
- [ ] Tests Love verts sans modification
- [ ] Rapport court #323 joint

### Lane C — Données & privacy (#310, #319, #265, #275)

- [ ] Test rouge IDOR/visibilité avant fix (#265, #275)
- [ ] `profileVisibility` appliqué sur `GET /:id` et `GET /:id/posts`
- [ ] Listes followers/following filtrées (privé, blocages, propriétaire)
- [ ] Schéma : `connections`, `connection_status`, `interested_count`,
      `companions_count` supprimés
- [ ] Migration écrite à la main + `_journal.json` à jour
- [ ] Migration testée sur base vierge **et** copie de la base courante
- [ ] `check:migrations` vert ; `meta/` non réécrit
- [ ] **2 approvals** dont 1 data/backend
- [ ] Aucun diff hors scope (§5)

### Lane D — Frontend (#315, #317)

- [ ] Aucun écran Connexion/Companions/Interested/Requests accessible
- [ ] Aucune clé React Query `['connections', …]`
- [ ] Profil : Follow / Following / Followers uniquement
- [ ] `useFollowState` + `followService` seuls utilisés pour l'état relationnel
- [ ] `PeopleNearbyMapV2` conservé, RSVP `interested` fonctionnel
- [ ] `LocationAudienceSection` rebranché sur Follow
- [ ] `npm run lint` + `npm run build` + e2e verts
- [ ] Captures d'écran profil + Friends jointes à la PR

### QA — #322 / #324

- [ ] Tests Follow/unfollow, PENDING privé, accept/refus, idempotence, blocage
- [ ] Tests « ami = mutuel ACCEPTED » (consent, stories, explore, partage)
- [ ] Tests listes paginées filtrées (blocages, `profileVisibility`, `countryVisibility`)
- [ ] Test notification `follow_request` (actionable, acteur masqué/bloqué)
- [ ] Test absence des routes legacy (404)
- [ ] Non-régression Love, RSVP `interested`, messages, blocages
- [ ] `docs/REPORT_P0_FOLLOW_AUDIT.md` : 15 issues P0 + les 3 déjà fermées,
      chaque case avec hash de commit
- [ ] Suites unitaires + intégration + e2e vertes en CI

## 11. Risques et parades

| Risque | Impact | Parade |
|---|---|---|
| Conflit `schema.ts` / `users.service.ts` entre C et autres lanes | Merge bloqué | C est propriétaire exclusif ; les autres lanes ouvrent une issue de coordination |
| Migration destructive appliquée sur la base partagée | Perte de données dev | Base dédiée `mcm_lane_c`, migration testée sur copie, merge C en dernier |
| `getSuggestions` supprimé avant le helper Follow | Serveur ne démarre plus | B merge avant A ; A rebase et vérifie `crons.ts` |
| Frontend affiche `undefined` après suppression des compteurs | Régression UX | D merge avant C ; test e2e profil |
| `PeopleNearbyMapV2` supprimé avec le dossier connections | RSVP événements cassé | Exception explicite dans le scope D + test e2e RSVP |
| Love modifié indirectement via consent | Régression produit | Diff Love vide exigé à chaque PR B/C, tests Love non modifiés |
| Worktrees existants non nettoyés | Confusion de branches | `git worktree remove` avant création, ou réutilisation documentée §6 |
| PR #241 Community en conflit | Retard M3 | Rebase après merge des lanes, merge en dernier |

## 12. Prochaines étapes immédiates

1. Merger **PR #325** (L0) dès CI verte.
2. Ouvrir les 4 worktrees (§6) et créer les branches `lane/A…` à `lane/D…`.
3. Lancer **B (#308)** en premier : contrat `social-relations.ts` + tests.
4. Lancer **A** et **D** en parallèle dès que B a poussé le contrat.
5. Lancer **C** sur base dédiée, sans merge avant A/B/D.
6. Ouvrir **QA #322** après consolidation, puis **#324** et enfin **Community #241**.
