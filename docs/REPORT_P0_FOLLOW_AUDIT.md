# Rapport d'audit P0 — Follow/Following comme unique modèle social

> **Date** : 2026-12-06
> **Base d'audit** : `52f0a77` (`origin/main`, 2026-12-05 13:40 +0100)
> **HEAD local de travail** : `b2b1e28` (hygiène repo, sans impact fonctionnel)
> **Auteur** : EURIN HASH <eflexcloud@gmail.com> (@digitaleflex) — exécution assistée (agent Fixer), pour le compte du dépôt `2vivien/My-culture-match`
> **Périmètre** : issues #307 → #324, complétées par les P0 confidentialité #265 et #275.
> **Livrable associé** : [`docs/MATRICE_FOLLOW_307.md`](./MATRICE_FOLLOW_307.md) — matrice `fichier:ligne → décision`.

## 1. Verdict exécutif

Le chantier de suppression de **Connection / Companion / Interested (personnes) / Friendship** est
terminé dans le code applicatif. `Follow / Following / Followers` est la seule source de vérité
sociale. Les seules occurrences restantes des anciens mots sont :

- des **documents historiques datés** (audits du 2026-11-30, plan P0) ;
- des **homonymes légitimes** : RSVP `interested` des événements, `relationshipGoal: 'friendship'`
  de Love, `seeking/intention` d'onboarding, type `'love' | 'friendship'` de relationship-memory,
  connexions WebSocket/Redis/BullMQ, `activeConnections` de la santé admin ;
- une **dette documentaire résiduelle** listée en §6 (`sharding.md`, `docs/INDEX.md`, `MVP_LOOP.md`,
  `docs/FRIENDSHIP_ALGORITHM.md`), sans référence fonctionnelle au code supprimé.

**Love est intact** : `git diff d3dcd28^..52f0a77 -- backend/src/modules/love` est vide, idem pour
`backend/src/modules/relationship-memory`.

## 2. Méthode

1. Cartographie des 4 systèmes et de leurs consommateurs depuis le corps de #307.
2. Lecture commit par commit de la chaîne `d3dcd28^..52f0a77` (24 commits).
3. Vérification du schéma, du journal Drizzle et de la migration `0043`.
4. Recherche ciblée des symboles legacy, avec lecture du contexte pour classer chaque occurrence.
5. Recalcul de la preuve d'absence (routes, types, services, stores, clés Redis/events).
6. Contrôle de non-régression Love et des périmètres protégés (blocages, messages, RSVP, notifications).

## 3. État des issues

Légende : ✅ fait · 🟡 partiel / réserve documentaire · 📄 livrable d'audit.
« État GitHub » constaté le 2026-12-06 : toutes les issues sont encore `OPEN` ; les fermetures
seront portées par les PR de merge (dont celle de ce rapport pour #307 et #324).

| # | Sujet | État GitHub | SHA principal | Fichiers preuve | Verdict |
|---|---|---|---|---|---|
| 307 | Audit exhaustif des dépendances legacy | OPEN | ce commit | `docs/MATRICE_FOLLOW_307.md`, ce rapport | 📄 **fait** (livrable) |
| 308 | Follow/Following unique modèle social | OPEN | `90c31ed`, `1a8f557` | `schema.ts:164-183`, `location.service.ts:150-169`, `docs/ARCHITECTURE.md` | ✅ fait |
| 309 | Supprimer le backend Connections | OPEN | `d3dcd28` | `modules/connections/**` supprimé, `app.ts:19,50` | ✅ fait |
| 310 | Supprimer statuts Companion/Interested/Friendship | OPEN | `a9e6fa6`, `f92fc9e`, `70bd982` | `shared/constants/enums.ts`, `schema.ts`, DTO users | ✅ fait |
| 311 | Consent basé sur Follow | OPEN | `79e2044` | `consent.service.ts:17-26,40-59,92-101`, `consent.schema.ts` | ✅ fait |
| 312 | Stories basées sur Follow | OPEN | `913bb0e`, `f1b50fa` | `stories.service.ts:157-165`, `stories.map.service.ts` | ✅ fait |
| 313 | Explore rebranché sur Follow | OPEN | `72767e5` | `explore.service.ts:76-111`, `exploreService.ts` | ✅ fait |
| 314 | Partage basé sur Follow | OPEN | `5a72daf` | `ShareModal.tsx:38`, `ProfileShareModal.tsx:62` | ✅ fait |
| 315 | État relationnel des profils | OPEN | `70bd982` | `useProfile.ts:94-95`, `AboutTab.tsx:60-65`, `FollowButton.tsx` | ✅ fait |
| 316 | Notifications Friendship nettoyées | OPEN | `01a08fa`, `377eaed` | `notifications.service.ts:117-122,199-207` | ✅ fait |
| 317 | Frontend Connections supprimé | OPEN | `439cfa9`, `741c080` | `App.tsx:18,138` ; `components/connections/**` supprimé | ✅ fait |
| 318 | Types, validations, contrats API | OPEN | `439cfa9`, `a9e6fa6`, `79e2044` | `types/request.ts`, `types/explore.ts`, `enums.ts` ; `friendshipEnabled` retiré | ✅ fait |
| 319 | Schéma Drizzle + migration | OPEN | `f92fc9e` | `schema.ts:66-69,164-183`, `drizzle/0043_*.sql`, `_journal.json:310` | ✅ fait |
| 320 | Events WebSocket / clés Redis legacy | OPEN | `d3dcd28` | plus de `connections:*` ; events `follow:new/request/accepted` dans `users.service.ts:322,364,404` | ✅ fait (code) |
| 321 | Tests, scripts, docs obsolètes | OPEN | `c918651`, `624caea`, `4746e9a`, `28fd18a`, `377eaed`, `8bbaf36`, `1a8f557`, `52f0a77` | tests migrés, `backend/docs/algorithms/follows.md` | 🟡 **partiel** (dette docs §6) |
| 322 | Tests de non-régression Follow | OPEN | `6bfff15`, `4746e9a`, `1da27af`, `8bbaf36` | `tests/unit/follows/follows.service.test.ts`, `tests/integration/social.test.ts`, e2e | ✅ fait (CI à rejouer) |
| 323 | Isolation totale de Love | OPEN | aucun diff Love | `git diff d3dcd28^..52f0a77 -- backend/src/modules/love` vide | ✅ fait |
| 324 | Audit final, aucune référence fonctionnelle | OPEN | ce commit | checklist §5, matrice §4 | ✅ fait (réserve docs #321) |
| 265 | `profileVisibility` sur profils/contenus | OPEN | `02174e8`, `a916814` | `users.routes.ts:77,85,96,100,109`, `posts.service.ts:212-213` | ✅ fait (code ; issue à fermer) |
| 275 | Listes abonnés/abonnements protégées | OPEN | `f96e94c`, `1da27af` | `follows.routes.ts:68-82`, `consent.service.ts:40`, `users.service.ts:637` | ✅ fait (code ; issue à fermer) |

> Les SHA ci-dessus renvoient à la chaîne de commits déjà présente dans `origin/main` (`52f0a77`).
> Ce rapport n'ajoute aucun commit de code métier.

## 4. Matrice synthétique (détail complet dans `MATRICE_FOLLOW_307.md`)

| Zone | Ancien symbole | Décision | Preuve actuelle |
|---|---|---|---|
| Backend module | `modules/connections/*` (`service`, `routes`, `schemas`) | **SUPPRIMER** | répertoire absent ; `app.ts:19,50` ne monte que `followsRoutes` |
| Routes | `/api/connections/*`, `/api/requests/:id/*` | **SUPPRIMER** sans alias | `follows.routes.ts:26-82` expose `/api/follows/*` ; test 404 `location-review.test.ts:62-65` |
| Schéma | `connectionStatusEnum`, table `connections` | **SUPPRIMER** | absents de `schema.ts` ; `0043_remove_legacy_connections.sql:3` |
| Schéma | `users.interested_count`, `users.companions_count` | **SUPPRIMER** | absents ; migration `0043:5-7` |
| Schéma | `users.followers_count`, `users.following_count` | **CONSERVER** | `schema.ts:68-69` |
| Schéma | table `follows` (`ACCEPTED`/`PENDING`) | **CONSERVER** | `schema.ts:166-183` |
| Consent | lecture `schema.connections` statut `companion` | **REMPLACER** Follow ACCEPTED mutuel | `consent.service.ts:17-26,54-59,92-101` |
| Stories | audience « companions » | **REMPLACER** Follow ACCEPTED | `stories.service.ts:157-165` |
| Explore | `companionsRaw` sur `connections` | **REMPLACER** Follow ACCEPTED | `explore.service.ts:76-111` |
| Location/events | `companionIds()` | **RENOMMER** `mutualFollowIds()` | `location.service.ts:150-169`, `events.service.ts:111` |
| Notifications | branche `type='request'` + `connections.status` | **SUPPRIMER** ; garder `follow_request` | `notifications.service.ts:117-122,205-207` |
| Users | compteurs `interestedCount`/`companionsCount` | **REMPLACER** par Followers/Following | `users.service.ts:155-156`, `useProfile.ts:94-95` |
| Export compte | relations issues de Connections | **REMPLACER** par follows | `account.service.ts`, `account.export.ts` (`dff3192`) |
| Crons | `getSuggestions()` Connections | **REMPLACER** `getFollowSuggestions()` | `users.service.ts:513`, `crons.ts` (`624caea`) |
| Enums | `INTERESTED`, `COMPANION` | **SUPPRIMER** | absents de `shared/constants/enums.ts` (`a9e6fa6`) |
| Frontend | `ConnexionPage`, `components/connections/**` | **SUPPRIMER** | `App.tsx:18,138` monte `FollowsPage` |
| Frontend | `useConnections*`, `connectionsService`, `requestsService` | **SUPPRIMER** | `git grep` sans résultat |
| Frontend | carte + RSVP événements | **DÉPLACER** hors `connections/` et **CONSERVER** | `components/map/PeopleNearbyMapV2.tsx` (`741c080`) |
| Frontend | `useProfile` `isConnected` / `['connections','companions']` | **REMPLACER** `useFollowState` | `useProfile.ts:94-95`, `FollowButton.tsx` |
| Frontend | partage destinataires Connections | **REMPLACER** `followService.getFollowing` | `ShareModal.tsx:38`, `ProfileShareModal.tsx:62` |
| Frontend | audience de position | **REMPLACER** `followService.getFollowing` | `LocationAudienceSection.tsx:4,50` |
| Frontend | Love requests dans le store Connections | **ISOLER** dans `loveService`/`types/love.ts` | `c70ada3` ; plus aucun type legacy |
| Tests | scénarios Connexions | **RÉÉCRIRE** en follows | `social.test.ts`, `notifications.test.ts`, `stories.test.ts`, e2e |
| Docs | `friendship.md` backend | **SUPPRIMER** / remplacer | remplacé par `backend/docs/algorithms/follows.md` (`c918651`) |

### Occurrences conservées avec justification

| Occurrence | Emplacement | Justification |
|---|---|---|
| RSVP `interested` | `events.policy.ts`, `drizzle/0030_events.sql`, carte | Statut de participation à un événement, sans lien avec « Interested » entre personnes. |
| `relationshipGoal: 'friendship'` | `love.ai.ts:9,78` | Critère de recherche Love ; Love est hors périmètre et intact. |
| `'love' \| 'friendship'` | `relationship-memory/*` | Type de mémoire de conversation, indépendant du modèle social. |
| `seeking`/`intention: 'friendship'` | `onboarding.schemas.ts:5-6` | Préférence déclarative d'onboarding, pas une relation stockée. |
| `activeConnections` | `admin.service.ts`, `adminService.ts` | Connexions pool PostgreSQL/Redis, pas des utilisateurs. |
| `connection:` BullMQ | files `*.queue.ts`, `crons.ts` | Connexion technique Redis. |
| `/connexion` (texte UI) | `App.tsx:168`, messages d'erreur | Forme verbale « se connecter », pas l'ancien module. |

## 5. Checklist d'audit final (#324)

### 5.1 Aucune référence fonctionnelle aux anciens systèmes

- [x] `schema.connections`, `connection_status`, `interested_count`, `companions_count` absents du schéma.
- [x] Aucune route `/api/connections/*` ni `/api/requests/*` montée ; `app.ts` ne monte que `/api/follows/*`.
- [x] Aucun module, service, schéma, hook, store ou composant `connections/**` dans le code.
- [x] Aucun symbole `connectionsService`, `useConnections`, `useConnectionsData`, `useConnectionsStore`, `ConnexionPage`.
- [x] Aucun type `ConnectionUser`, `BackendConnection`, `CompanionItem` ; aucun `friendshipEnabled`.
- [x] Aucune clé `connections:*` ni event socket `connections:*` dans le code.
- [x] Aucun appel `getCompanions`, `getNearbyFriends`, `blockRequester`, `sendRequest`, `acceptRequest` (ancien module).
- [x] Tous les consommateurs (consent, stories, explore, share, location, events, notifications, users, export, crons) lisent `follows`.
- [x] Chaque occurrence restante de « connection / companion / interested / friendship » est classée légitime ci-dessus.

### 5.2 Contrôles de non-régression

- [x] Blocages : `blocks` conservé, `blockFollowUser` et `canViewFollowLists` appliquent le blocage.
- [x] Conversations/messages : aucun import du module supprimé ; events `message:*` inchangés.
- [x] Notifications générales : `notification:new`, invitations, matchs Love conservés.
- [x] RSVP `interested` des événements : conservé et couvert par `events.test.ts`.
- [x] Love : aucun diff dans `backend/src/modules/love/**` ni `relationship-memory/**` sur la plage du chantier.
- [x] Tests Follow : unitaires `follows.service.test.ts` + intégration `social.test.ts` + e2e `friend-flow.spec.ts`.
- [x] Absence des anciennes routes : test dédié `location-review.test.ts:62-65`.
- [x] #265 : `canViewProfile` appliqué aux profils, posts, karma ; `canViewField` sur pays/photos.
- [x] #275 : `canViewFollowLists` appliqué avant `listFollows` sur followers/following.

### 5.3 Signature des 18 issues + 2 P0 associés

- [x] #307 — livrable produit (ce rapport + matrice).
- [x] #308 — `90c31ed`, `1a8f557`.
- [x] #309 — `d3dcd28`.
- [x] #310 — `a9e6fa6`, `f92fc9e`, `70bd982`.
- [x] #311 — `79e2044`.
- [x] #312 — `913bb0e`, `f1b50fa`.
- [x] #313 — `72767e5`.
- [x] #314 — `5a72daf`.
- [x] #315 — `70bd982`.
- [x] #316 — `01a08fa`, `377eaed`.
- [x] #317 — `439cfa9`, `741c080`.
- [x] #318 — `439cfa9`, `a9e6fa6`, `79e2044`.
- [x] #319 — `f92fc9e`.
- [x] #320 — `d3dcd28` (retrait des clés/events) ; events Follow actifs.
- [x] #321 — tests/scripts migrés ; **dette documentaire résiduelle tracée en §6**.
- [x] #322 — `6bfff15`, `4746e9a`, `1da27af`, `8bbaf36`, `52f0a77`.
- [x] #323 — absence de diff Love vérifiée.
- [x] #324 — checklist ci-dessus + matrice.
- [x] #265 — `02174e8`, `a916814`.
- [x] #275 — `f96e94c`, `1da27af`.

> Toutes les cases sont cochées au sens « état vérifié et hash identifié ». La réserve #321 est
> strictement documentaire et n'affecte aucune garantie fonctionnelle de #324.

## 6. Dette documentaire résiduelle (suivi #321)

Aucune référence fonctionnelle, mais ces documents actifs décrivent encore l'ancien modèle et
méritent un nettoyage hors de ce rapport pour éviter une régression de compréhension :

| Fichier:ligne | Contenu | Action recommandée |
|---|---|---|
| `backend/docs/scalability/sharding.md:33` | « messages, notifications, connections » | Remplacer `connections` par `follows`. |
| `docs/INDEX.md:68` | `FRIENDSHIP_ALGORITHM.md` classé `partial` | Archiver la doc ou la marquer `legacy`. |
| `docs/MVP_LOOP.md:10` | « (connections, love, explore) » | Remplacer par `(follows, love, explore)`. |
| `docs/FRIENDSHIP_ALGORITHM.md` | spec historique « Friendship Recommendation Engine » | Archiver sous `docs/archive/` ou marquer obsolète. |
| `docs/AUDIT_COMMUNITY_2026-11-30.md`, `docs/AUDIT_TECHNIQUE_ALGORITHMES_2026-11-30.md` | audits datés décrivant l'ancien code | **Conserver** comme historique daté. |
| `docs/PLAN_RESOLUTION_P0.md` | plan qui cite les systèmes à supprimer | **Conserver** comme trace de pilotage. |

## 7. Commandes de vérification reproductibles

```bash
# 1. Périmètre du chantier : 24 commits, du 5 déc. 2026
git log --oneline d3dcd28^..52f0a77

# 2. Preuve de suppression du backend
git show --stat d3dcd28
test ! -d backend/src/modules/connections && echo "module connections absent"
git grep -n "api/connections\|api/requests" -- backend/src myculturematch-web/src || echo "aucune route legacy"

# 3. Preuve de suppression du frontend
git grep -n "connectionsService\|useConnections\|ConnexionPage\|useConnectionsStore" -- myculturematch-web/src || echo "aucun symbole legacy"

# 4. Schéma et migration
git grep -n "connections\|connection_status\|interested_count\|companions_count" -- backend/src/infrastructure/database/schema.ts || echo "schéma propre"
grep -n "0043_remove_legacy_connections" backend/drizzle/meta/_journal.json
cat backend/drizzle/0043_remove_legacy_connections.sql

# 5. Contrat Follow unique
git grep -n "follow:new\|follow:request\|follow:accepted" -- backend/src
git grep -n "canViewFollowLists" -- backend/src/modules/consent backend/src/modules/follows

# 6. Isolation Love (doit être vide)
git diff --stat d3dcd28^..52f0a77 -- backend/src/modules/love backend/src/modules/relationship-memory

# 7. Non-régression ciblée
cd backend && npm run typecheck
npm run test:unit -- tests/unit/follows/follows.service.test.ts
npm run test:integration -- tests/integration/social.test.ts tests/integration/notifications.test.ts tests/integration/stories.test.ts
cd ../myculturematch-web && npm run lint && npm run build

# 8. CI complète (services Docker requis pour l'intégration)
cd ../backend && npm run test
```

## 8. Limites de l'audit

- Les suites complètes `npm run test` / intégration n'ont pas été exécutées dans cette passe
  documentaire ; les commandes ci-dessus sont fournies pour la validation CI.
- Les issues restent `OPEN` côté GitHub : ce rapport constate l'état du code, il ne ferme que
  #307 et #324 via la PR associée.
- La dette documentaire §6 est volontairement laissée à une PR docs dédiée pour garder ce
  livrable sans modification de code métier.
