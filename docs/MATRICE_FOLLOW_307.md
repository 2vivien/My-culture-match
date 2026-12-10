# Matrice #307 — `fichier:ligne → décision`

> **Issue** : #307 « Audit exhaustif des dépendances Connection / Companion / Interested / Friendship ».
> **Date** : 2026-12-06 · **Base** : `52f0a77`.
> **Rapport associé** : [`docs/REPORT_P0_FOLLOW_AUDIT.md`](./REPORT_P0_FOLLOW_AUDIT.md).
>
> Les lignes « Réf. #307 » sont celles citées dans l'issue, avant suppression. La colonne
> « Preuve actuelle » donne le fichier:ligne vérifié après chantier. Les décisions sont :
> **SUPPRIMER**, **REMPLACER par Follow**, **RENOMMER**, **DÉPLACER**, **CONSERVER**.

## 1. Backend — module Connections

| Fichier:ligne (réf. #307) | Symbole | Décision | Preuve actuelle |
|---|---|---|---|
| `backend/src/modules/connections/connections.service.ts:18` | clé Redis `connections:${userId}` (SET) | **SUPPRIMER** | répertoire `modules/connections/` absent (`d3dcd28`) |
| `connections.service.ts:202` | `toConnectionProfile()` | **SUPPRIMER** | absent ; `FollowListDto`/`FollowUser` le remplacent |
| `connections.service.ts:313-400` | `getNearbyFriends()` | **SUPPRIMER** | People Nearby lit `follows` via `location.service.ts:150-169` |
| `connections.service.ts:435-436,496-497,559-560,579-580` | `sadd`/`srem` cache `connections:*` | **SUPPRIMER** | aucune clé `connections:*` dans le code |
| `connections.service.ts:439-440,475,500-501` | events `connections:companion`, `connections:request` | **REMPLACER** | `follow:new`/`follow:request`/`follow:accepted` (`users.service.ts:322,364,404`) |
| `connections.routes.ts:11-25` | `/api/connections/*`, `/api/requests/*` | **SUPPRIMER** | `follows.routes.ts:26-82` ; test 404 `location-review.test.ts:62-65` |
| `connections.schemas.ts:1-11` | validations Connections | **SUPPRIMER** | fichier absent |
| `backend/src/app.ts:19` | import `connectionsRoutes` | **REMPLACER** | `app.ts:19` importe `followsRoutes` |
| `backend/src/app.ts:51` | montage `connectionsRoutes` | **REMPLACER** | `app.ts:50` monte `followsRoutes` sur `/api` |
| `backend/src/modules/workers/crons.ts:7` | import `getSuggestions` | **REMPLACER** | `getFollowSuggestions` (`users.service.ts:513`, commit `624caea`) |
| `backend/src/modules/notifications/notifications.service.ts:8` | import `acceptRequest`/`declineRequest` | **REMPLACER** | importe `acceptFollowRequest`/`declineFollowRequest` (`:9`) |
| `notifications.service.ts:127-133` | `actionable` via `connections.status='request'` | **REMPLACER** | branche `follow_request` (`:117-122`) |
| `notifications.service.ts:208-219` | actions `acceptRequest`/`declineRequest` | **REMPLACER** | `handleNotificationAction` Follow (`:199-207`) |

## 2. Schéma Drizzle et migration

| Fichier:ligne (réf. #307) | Symbole | Décision | Preuve actuelle |
|---|---|---|---|
| `backend/src/infrastructure/database/schema.ts:6` | `connectionStatusEnum` | **SUPPRIMER** | absent |
| `schema.ts:71-72` | `interestedCount`, `companionsCount` | **SUPPRIMER** | absents ; `followersCount`/`followingCount` en `:68-69` |
| `schema.ts:547` | table `connections` | **SUPPRIMER** | absente ; table `follows` en `:166-183` |
| `schema.ts:169-188` (réf. #308) | table `follows`, PK, index | **CONSERVER** | `:166-183`, index `:181-183` |
| `drizzle/0000_neat_cable.sql:1,26-33,262-263,273-274,305` | création historique Connections | **CONSERVER** (historique immuable) | migration non réécrite, conformément à #319 |
| `drizzle/people-nearby-hardening.sql:14-20` | index partiels Connections | **CONSERVER** (historique) | non réécrit |
| `backend/drizzle/0043_remove_legacy_connections.sql:1-9` | `DROP TABLE`, `DROP COLUMN`, `DROP TYPE` | **AJOUTER** | migration présente (`f92fc9e`) |
| `backend/drizzle/meta/_journal.json:310` | entrée `0043_remove_legacy_connections` | **AJOUTER** | entrée idx 43 présente |

```sql
-- backend/drizzle/0043_remove_legacy_connections.sql (extrait)
DROP TABLE IF EXISTS "public"."connections";
ALTER TABLE "public"."users"
  DROP COLUMN IF EXISTS "interested_count",
  DROP COLUMN IF EXISTS "companions_count";
DROP TYPE IF EXISTS "public"."connection_status";
```

## 3. Backend — consommateurs indirects

### 3.1 Consent

| Fichier:ligne (réf. #307) | Ancien comportement | Décision | Preuve actuelle |
|---|---|---|---|
| `consent.service.ts:15` | `relationFlags` lit `connections` statut `companion` | **REMPLACER** Follow ACCEPTED mutuel | `consent.service.ts:17-26` |
| `consent.service.ts:51` | `canSendFriendRequest` + `friendshipEnabled` | **REMPLACER** contrôle de demande de suivi | `requestVisibility` + `isPrivate` ; `friendshipEnabled` absent |
| `consent.service.ts:53` | `canContact` `'friends'` = companions | **REMPLACER** suivi mutuel ACCEPTED | `consent.service.ts:54-59` |
| `consent.service.ts:76-87` | `viewableFieldsFor` par lots Connections | **REMPLACER** follows ACCEPTED | `consent.service.ts:92-101` |
| `consent.schema.ts:14` | `friendshipEnabled` | **SUPPRIMER** | absent |
| `consent.routes.ts:16` | validation `friendshipEnabled` | **SUPPRIMER** | absente |
| `consent.service.ts` (ajout #275) | aucune garde des listes | **AJOUTER** `canViewFollowLists` | `:40` ; appel `follows.routes.ts:70` |
| `consent.service.ts:7,14,52` | flags Love | **CONSERVER** à l'identique | `loveEnabled`, `loveProposalEnabled`, `loveLikeVisibility`, `isAdultForLove` inchangés |

### 3.2 Stories

| Fichier:ligne (réf. #307) | Ancien comportement | Décision | Preuve actuelle |
|---|---|---|---|
| `stories.service.ts:159-180` | audience `connections` statut `companion` | **REMPLACER** Follow ACCEPTED (deux sens) | `stories.service.ts:157-165` |
| `stories.service.ts:94` | commentaire « compagnons » | **REMPLACER** libellé Follow | `:94` « follows acceptés » |
| `stories.map.service.ts:69` | `companionIds()` | **RENOMMER** `mutualFollowIds()` | `f1b50fa` |

### 3.3 Explore

| Fichier:ligne (réf. #307) | Ancien comportement | Décision | Preuve actuelle |
|---|---|---|---|
| `explore.service.ts:77-114` | `companionsRaw` sur `connections` | **REMPLACER** Follow ACCEPTED | `:76-111` |
| `explore.service.ts:188` | retour `companions` | **REMPLACER** par `following`/`follows` | contrat adapté front (`72767e5`) |
| `explore.routes.ts:9` | commentaire Connections | **REMPLACER** | `f1b50fa` |
| `myculturematch-web/src/services/exploreService.ts:7` | `CompanionItem` | **REMPLACER** type Follow | `types/explore.ts` migré |
| `components/explore/ExploreConnectionsTab.tsx` | onglet Connexions | **SUPPRIMER** | fichier absent (`439cfa9`) |

### 3.4 Location, events, notifications, users, export

| Fichier:ligne (réf. #307) | Ancien comportement | Décision | Preuve actuelle |
|---|---|---|---|
| `location.service.ts:150-169` | `companionIds()` | **RENOMMER** `mutualFollowIds()` | `:150-169`, `f1b50fa` |
| `location.nearby-notify.service.ts:61` | `companionIds()` | **RENOMMER** | `f1b50fa` |
| `map-notes.service.ts:51` | `companionIds()` | **RENOMMER** | `f1b50fa` |
| `events.service.ts:111` | `companionIds()` | **RENOMMER** | importe `mutualFollowIds` (`:6`) |
| `users.service.ts:74-75,124` | DTO `interestedCount`/`companionsCount` | **SUPPRIMER** | absents ; `followersCount`/`followingCount` (`:155-156`) |
| `users.service.ts:337-431` | — | **CONSERVER/ÉTENDRE** transitions Follow | `followUser`, `unfollowUser`, `getFollowState`, `acceptFollowRequest` |
| `users.service.ts:513-573` | suggestions Connections | **REMPLACER** `getFollowSuggestions` | visibilité + blocage + follow |
| `users.service.ts:637-...` | `listFollows` | **CONSERVER** + filtre blocage/visibilité | `f96e94c`, `1da27af` |
| `users/account.service.ts:34` | relations Connections exportées | **REMPLACER** follows | `dff3192` |
| `users/account.export.ts` | type de relation legacy | **REMPLACER** follows | `dff3192` |
| `shared/constants/enums.ts:4,6` | `INTERESTED`, `COMPANION` | **SUPPRIMER** | absents (`a9e6fa6`) |

## 4. Frontend

### 4.1 Pages, composants, hooks, stores, services

| Fichier:ligne (réf. #307) | Symbole | Décision | Preuve actuelle |
|---|---|---|---|
| `myculturematch-web/src/App.tsx:23,145` | import + rendu `ConnexionPage` | **REMPLACER** | `App.tsx:18,138` importe/rend `FollowsPage` |
| `components/connections/CompanionCard.tsx` | carte compagnon | **SUPPRIMER** | absent (`439cfa9`) |
| `components/connections/CompanionRow.tsx` | ligne compagnon | **SUPPRIMER** | absent |
| `components/connections/RequestCard.tsx`, `RequestRow.tsx` | demandes | **SUPPRIMER** | absents |
| `components/connections/UserCard.tsx`, `UserRow.tsx` | utilisateurs | **SUPPRIMER** | absents |
| `components/connections/StatsHeader.tsx` | compteurs | **SUPPRIMER** | absent |
| `components/connections/ConnectionsTabs.tsx`, `ConnectionsSearch.tsx` | onglets/recherche | **SUPPRIMER** | absents |
| `components/connections/tabs/{Compagnons,Demandes,Interested,Suggestions}Tab.tsx` | onglets | **SUPPRIMER** | absents |
| `components/connections/tabs/ConnectionsEmptyState.tsx` | état vide | **SUPPRIMER** | absent |
| `components/explore/ExploreConnectionsTab.tsx` | onglet Explore | **SUPPRIMER** | absent |
| `components/requests/RequestCard.tsx` | demandes génériques | **SUPPRIMER** | absent |
| `pages/ConnexionPage.tsx` | page historique | **SUPPRIMER** | absent |
| `hooks/useConnections.ts` | data fetching | **SUPPRIMER** | absent |
| `hooks/useConnectionsData.ts` | store de données | **SUPPRIMER** | absent |
| `hooks/useRequests.ts` | demandes | **SUPPRIMER** | absent |
| `stores/useConnectionsStore.ts` | store Zustand | **SUPPRIMER** | absent |
| `services/connectionsService.ts` | API Connections | **SUPPRIMER** | absent |
| `services/requestsService.ts` | API Requests | **SUPPRIMER** | absent |
| `lib/router.ts` | route `Connexions` | **SUPPRIMER** | `439cfa9` |
| `types/request.ts` | `ConnectionUser`/`BackendConnection` | **SUPPRIMER** | absent |
| `types/explore.ts:...` | `CompanionItem` | **REMPLACER** type Follow | `72767e5` |

### 4.2 Composants conservés et rebranchés

| Fichier:ligne | Rôle | Décision | Preuve |
|---|---|---|---|
| `components/map/PeopleNearbyMapV2.tsx` | carte proximité + RSVP `interested` | **DÉPLACER** puis **CONSERVER** | déplacé de `connections/` vers `map/` (`741c080`) |
| `components/map/LocationAudienceSection.tsx` | audience de position | **REMPLACER** `followService.getFollowing` | `:4,50` (`c918845`) |
| `components/map/EventCreateDialog.tsx`, `MapStateNotice.tsx`, `PlaceProposalDialog.tsx`, `PlaceReportButton.tsx`, `mapMarkers.ts` | outils carte | **DÉPLACER** | `741c080` |
| `pages/FollowsPage.tsx:1-...` | demandes + suggestions + privacy | **CONSERVER** | basé `useFollows` (`1a8f557`) |
| `components/follows/FollowButton.tsx:1-...` | action relationnelle | **CONSERVER** | `useFollowActions` |
| `components/follows/FollowRequestsBanner.tsx` | bannière demandes | **CONSERVER** | — |
| `components/follows/InlineFollowerRecommendation.tsx` | suggestion inline | **CONSERVER** | — |
| `components/profile/FollowListModal.tsx` | listes followers/following | **CONSERVER** | `ProfileHeader.tsx:9,189` |
| `hooks/useFollows.ts:1-...` | queries/mutations Follow | **CONSERVER** | `followService` |
| `services/followService.ts:41-76` | API Follow | **CONSERVER** | endpoints `/api/follows/*` |
| `components/feed/ShareModal.tsx:36-40` | destinataires Connections | **REMPLACER** | `:38` `followService.getFollowing` (`5a72daf`) |
| `components/profile/ProfileShareModal.tsx:59-64` | destinataires Connections | **REMPLACER** | `:62` idem |
| `hooks/useProfile.ts:96-113` | `['connections','companions']`, `isConnected` | **REMPLACER** `useFollowState` + compteurs Follow | `:94-95` |
| `stores/useAppStore.ts:62-63` | compteurs legacy | **SUPPRIMER** | `70bd982` |
| `types/user.ts:44-45` | compteurs legacy | **REMPLACER** Followers/Following | `:44-45` |
| `components/profile/tabs/AboutTab.tsx:60-65` | libellés compteurs | **REMPLACER** Followers/Following | `:60,65` |
| `components/settings/rows/ConnectionRow.tsx` | réglage Connections | **REMPLACER/SUPPRIMER** | plus de libellé relationnel legacy |
| `pages/LoveRequestsPage.tsx`, `services/loveService.ts`, `types/love.ts` | demandes Love | **ISOLER** puis **CONSERVER** | `c70ada3` ; aucun type Connections restant |

## 5. Tests, e2e et scripts

| Fichier:ligne (réf. #307) | Contenu legacy | Décision | Preuve actuelle |
|---|---|---|---|
| `backend/tests/integration/social.test.ts:337-447` | scénarios Connexions | **RÉÉCRIRE** Follow | `4746e9a` ; visibilité `f96e94c`, `1da27af` |
| `backend/tests/integration/notifications.test.ts:86-147,206` | demandes Friendship | **RÉÉCRIRE** Follow | `377eaed` |
| `backend/tests/integration/stories.test.ts:70` | companions | **RÉÉCRIRE** Follow | `28fd18a` |
| `backend/tests/unit/workers/crons.test.ts:23` | mock `getSuggestions` | **REMPLACER** `getFollowSuggestions` | `624caea` |
| `backend/tests/unit/users/users.service.test.ts:31` | compteurs legacy | **REMPLACER** | `70bd982` |
| `backend/tests/unit/location/location.policy.test.ts:9` | libellé « companions » | **RENOMMER** « mutual follows » | `90c31ed` |
| `backend/tests/unit/follows/follows.service.test.ts` | — | **AJOUTER** non-régression Follow | `6bfff15` (82 lignes) |
| `backend/tests/integration/location-review.test.ts:62-65` | preuve absence route | **CONSERVER** | teste 404 `/api/connections/nearby` |
| `myculturematch-web/e2e/support/fakeFriendApi.ts:267-272` | mocks `/api/connections/*` | **REMPLACER** mocks Follow | `8bbaf36`, `52f0a77` |
| `myculturematch-web/e2e/friend-flow.spec.ts` | parcours Connexions | **RÉÉCRIRE** Follow | `8bbaf36`, `52f0a77` |
| `backend/scripts/**` | recherche legacy | **VÉRIFIÉ** : aucune occurrence | `git grep` vide |

## 6. Documentation

| Fichier:ligne (réf. #307) | Contenu | Décision | Preuve actuelle |
|---|---|---|---|
| `backend/docs/algorithms/friendship.md` | algorithme Friendship | **SUPPRIMER** | remplacé par `backend/docs/algorithms/follows.md` (`c918651`) |
| `backend/docs/README.md` | index algorithmes | **REMPLACER** Follow | lien `follows.md` |
| `docs/CONSENT_TRUST_SAFETY.md:8,19` | relations companion | **REMPLACER** Follow | `1a8f557` |
| `docs/frontend/01-ARCHITECTURE.md:30,67` | Connexions | **REMPLACER** Follow | `1a8f557` |
| `docs/frontend/02-FONCTIONNALITES-ETAT.md:49` | Connexions | **REMPLACER** Follow | `1a8f557` |
| `docs/frontend/04-API-INTEGRATION.md:27` | endpoints Connections | **REMPLACER** Follow | `1a8f557` |
| `docs/ANALYTICS_EVENTS.md:23` | événements Connections | **REMPLACER** Follow | `1a8f557` |
| `docs/ARCHITECTURE.md` | modèle social | **REMPLACER** Follow + migration 0043 | `1a8f557` |
| `stack.md` | stack/relations | **REMPLACER** Follow | `1a8f557` |
| `CLAUDE.md` | consignes agent | **REMPLACER** Follow | `1a8f557` |
| `docs/AUDIT_COMMUNITY_2026-11-30.md`, `docs/AUDIT_TECHNIQUE_ALGORITHMES_2026-11-30.md` | audits datés | **CONSERVER** historique | annotation date/legacy |
| `docs/PLAN_RESOLUTION_P0.md` | plan de suppression | **CONSERVER** pilotage | — |
| `backend/docs/scalability/sharding.md:33` | « messages, notifications, connections » | **REMPLACER** (dette) | voir rapport §6 |
| `docs/INDEX.md:68` | `FRIENDSHIP_ALGORITHM.md` `partial` | **ARCHIVER** (dette) | voir rapport §6 |
| `docs/MVP_LOOP.md:10` | « connections » | **REMPLACER** (dette) | voir rapport §6 |
| `docs/FRIENDSHIP_ALGORITHM.md` | spec historique | **ARCHIVER** (dette) | voir rapport §6 |

## 7. Homonymes légitimes à conserver

| Fichier:ligne | Occurrence | Pourquoi conserver |
|---|---|---|
| `backend/src/modules/events/events.policy.ts:6` | RSVP `interested` | Participation à un événement, pas une relation entre personnes. |
| `backend/src/modules/events/events.service.ts:40,86,222` | `interested` | Même raison. |
| `backend/drizzle/0030_events.sql:26` | colonne RSVP | Schéma événement. |
| `backend/src/modules/love/love.ai.ts:9,78` | `relationshipGoal: 'friendship'` | Critère de recherche Love, système isolé. |
| `backend/src/modules/relationship-memory/*.ts` | `'love' \| 'friendship'` | Type de mémoire de conversation. |
| `backend/src/modules/onboarding/onboarding.schemas.ts:5-6` | `seeking`/`intention` | Préférences déclaratives d'onboarding. |
| `backend/src/modules/admin/admin.service.ts:593,653` | `activeConnections` | Connexions pool PostgreSQL/Redis. |
| `backend/src/**/*.queue.ts`, `workers/crons.ts` | `connection: { url }` | Connexion technique BullMQ/Redis. |
| `backend/src/infrastructure/websocket/index.ts` | `io.on('connection')` | Événement natif socket.io. |
| `myculturematch-web/src/services/adminService.ts:70` | `activeConnections` | Métrique de santé. |
| `myculturematch-web/src/components/settings/sections/NotificationsSection.tsx:17` | libellé « Matches & Companions » | Copie produit à revoir hors P0 (non fonctionnel). |

## 8. Chaîne d'appels critique (avant → après)

```text
AVANT
  app.ts → connectionsRoutes
    → connections.service
      → schema.connections
      → consent.relationFlags / stories audience / explore / notifications
      → Redis connections:{userId} + socket connections:*
      → workers/crons.getSuggestions

APRÈS
  app.ts → followsRoutes
    → users.service (followUser, unfollowUser, accept/decline, getFollowState,
                     getFollowSuggestions, listFollows, blockFollowUser)
    → schema.follows (ACCEPTED | PENDING)
    → consent.relationFlags / stories audience / explore / notifications
    → Redis feed:following:{userId} + socket follow:new|request|accepted
    → workers/crons.getFollowSuggestions
```

## 9. Preuves d'absence (commandes)

```bash
# Aucun module, aucune route, aucun symbole
git grep -n "modules/connections\|api/connections\|api/requests" -- backend/src myculturematch-web/src
git grep -n "connectionsService\|useConnectionsStore\|useConnectionsData\|useConnections\|ConnexionPage" -- myculturematch-web/src
git grep -n "connection_status\|schema.connections\|companionsCount\|interestedCount\|friendshipEnabled" -- backend/src myculturematch-web/src

# Chaque commande doit retourner un code 1 / aucune ligne.
```

**Conclusion #307** : la matrice couvre les quatre systèmes, la chaîne d'appels critique est
documentée, les occurrences légitimes sont justifiées et aucune référence fonctionnelle ne subsiste.
