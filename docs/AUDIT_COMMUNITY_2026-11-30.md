# AUDIT — Fonctionnalités liées à la « Communauté » — My Culture Match

> Audit exhaustif des fonctionnalités liées à la communauté (tribus/communities, follows, connexions/compagnons, explore, culture cards, événements, lieux). Réalisé le 30/11/2026.

---

## 1. Cœur communautaire : Tribus (communities)

- **Backend** (`backend/src/modules/tribes/`) : CRUD complet — création, détail, liste, patch, suppression ; adhésion (join/leave) ; tribus privées + demandes d'adhésion (approve/decline/cancel) ; posts dans la tribu ; votes up/down ; pin/unpin ; règles CRUD ; modérateurs (promotion/rétrogradation) ; flairs CRUD + assignation aux posts ; signalements (tribu + post) ; sanctions (mute/ban) ; rapports ; incrément visiteurs.
- **Frontend** : `TribuDetailView`, `TribuHeader`, `TribuPostCard`, `TribuRules`, `TribuMods`, `TribuFlairBar`, `TribuJoinRequests`, `TribuPrivateNotice`, `TribuSettingsView`, `CreateTribeModal` (multi-étapes) ; `useTribu` (API réelles).
- **Endpoints** : `/api/tribes/*`, `/api/tribu/posts/:id/upvote`.
- **Statut** : ✅ Implémenté (backend + frontend).

## 2. Follows (abonnements)

- **Backend** (`backend/src/modules/follows/` + `users.service.ts`) : follow/unfollow, comptes privés, demandes de follow, acceptation/refus, suggestions, blocage, suppression de suggestion, rate-limit (30/h, 200/j), liste followers/following.
- **Frontend** : `FollowButton`, `FollowRequestsBanner`, `SuggestionsCarousel`, `FollowsPage`, `useFollows`, `followService`.
- **Endpoints** : `/api/follows/*`, `/api/users/:id/follow`.
- **Statut** : ✅ Implémenté.

## 3. Connexions / Compagnons (réseau social)

- **Backend** (`backend/src/modules/connections/`) : suggestions (score culturel), intéressés, demandes reçues, compagnons, envoyer/accepter/refuser/bloquer/supprimer, gate de consentement (`FRIENDSHIP_CONSENT_REQUIRED`). `/api/connections/nearby` volontairement retiré.
- **Frontend** : `ConnexionPage`, onglets Suggestions/Interested/Demandes/Compagnons, cartes/rows, `useConnections`, `connectionsService`.
- **Endpoints** : `/api/connections/*`, `/api/requests/:id/*`.
- **Statut** : ✅ Implémenté.

## 4. Explore (hub d'exploration)

- **Backend** (`backend/src/modules/explore/`) : agrégat tribes/companions/images/videos.
- **Frontend** : `ExploreColumn` (onglets Tribu/Posts/Reels/Videos), `ExploreTribesTab`, `TribeCard`, `ExploreSearchResults`.
- **Statut** : 🟡 Partiel — bouton Join en Explore ne persiste rien (état local uniquement) ; onglets Connexions/Images morts ; `selectedTribeId` non défini au clic ; vidéos = images postées ; pas de culture cards/events/places dans Explore.
- **Endpoints** : `GET /api/explore`.

## 5. Culture Cards

- **Backend** : 6 cartes seed hard-codées, route publique.
- **Frontend** : `CultureCard.tsx` existe mais **non monté** nulle part.
- **Statut** : 🟡 Mock / statique, non utilisé.

## 6. Événements (community events)

- **Backend** (`backend/src/modules/events/`) : création, listing géolocalisé, visibilité public/tribu/amis, RSVP, annulation.
- **Frontend** : `EventCreateDialog`, intégré dans `PeopleNearbyMapV2`.
- **Statut** : ✅ Implémenté (surface Maps uniquement, pas Explore).

## 7. Lieux culturels (places)

- **Backend** (`backend/src/modules/places/`) : proposer/lister/mine/supprimer, modération admin (approve/reject), anti-doublon, rate-limit, policy de signalement.
- **Frontend** : `PlaceProposalDialog`, `PlaceReportButton`, `StoryPlaceDialog`.
- **Statut** : ✅ Implémenté (surface Maps).

## 8. Touchpoints transverses

- **Feed** : feed `following` + fanout aux abonnés ; suggestions carousel.
- **Search** : recherche users/posts/tribes.
- **Notifications** : follow/connection notifications.
- **Safety/Moderation/Consent** : blocage, signalements, consentement amitié, sanctions tribu.
- **Account deletion** : succession de propriété des tribus (`account.tribes.ts`).
- **Culture engine** : scoring utilisé pour suggestions/amitiés.

## 9. Lacunes identifiées (à corriger)

1. `useExplore.toggleJoinTribe` ne persiste pas l'adhésion (pas d'appel API).
2. Clic sur une `TribeCard` en Explore n'ouvre pas la tribu (pas de `selectedTribeId`).
3. `useAppStore.joinTribe()` est local-only.
4. Onglets Explore morts (Connexions, Images).
5. Culture Cards statiques et composant non monté.
6. Explore n'inclut pas events/places/culture-cards ; vidéos = images.
7. Pas de tests pour `/api/explore` (agrégat) ni culture-cards ni hooks frontend connections.
8. `docs/EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md` et `FRIENDSHIP_ALGORITHM.md` marqués partiels.

## 10. Matrice de statut global

| Fonctionnalité | Backend | Frontend | Tests | Docs |
|---|---|---|---|---|
| Tribus | ✅ | ✅ | ✅ | ✅ |
| Follows | ✅ | ✅ | ✅ | ✅ |
| Connexions/Compagnons | ✅ | ✅ | ✅ | ✅ |
| Explore | 🟡 | 🟡 | 🟡 | 🟡 |
| Culture Cards | 🟡 mock | ❌ non monté | ❌ | — |
| Events | ✅ | ✅ (Maps) | ✅ | ✅ |
| Places | ✅ | ✅ (Maps) | ✅ | ✅ |

---

## Annexe A — Endpoints backend (communauté)

### `/api/tribes` (auth requis)
| Méthode | Chemin |
|---|---|
| GET | `/api/tribes` |
| GET | `/api/tribes/mine` |
| POST | `/api/tribes` |
| GET | `/api/tribes/:id` |
| PATCH | `/api/tribes/:id` |
| DELETE | `/api/tribes/:id` |
| POST | `/api/tribes/:id/join` |
| DELETE | `/api/tribes/:id/join-request` |
| GET | `/api/tribes/:id/join-requests` |
| POST | `/api/tribes/:id/join-requests/:userId/approve` |
| POST | `/api/tribes/:id/join-requests/:userId/decline` |
| DELETE | `/api/tribes/:id/leave` |
| GET | `/api/tribes/:id/posts` |
| POST | `/api/tribes/:id/posts` |
| POST | `/api/tribes/:id/posts/:postId/pin` |
| DELETE | `/api/tribes/:id/posts/:postId/pin` |
| GET | `/api/tribes/:id/flairs` |
| POST | `/api/tribes/:id/flairs` |
| DELETE | `/api/tribes/:id/flairs/:flairId` |
| PUT | `/api/tribes/:id/posts/:postId/flair` |
| GET | `/api/tribes/:id/rules` |
| POST | `/api/tribes/:id/rules` |
| PATCH | `/api/tribes/:id/rules/:ruleId` |
| DELETE | `/api/tribes/:id/rules/:ruleId` |
| GET | `/api/tribes/:id/moderators` |
| POST | `/api/tribes/:id/moderators` |
| DELETE | `/api/tribes/:id/moderators/:userId` |
| POST | `/api/tribes/:id/report` |
| POST | `/api/tribes/:id/posts/:postId/report` |
| GET | `/api/tribes/:id/reports` |
| GET | `/api/tribes/:id/sanctions` |
| POST | `/api/tribes/:id/sanctions` |
| DELETE | `/api/tribes/:id/sanctions/:userId` |

### `/api/tribu`
| Méthode | Chemin |
|---|---|
| POST | `/api/tribu/posts/:id/upvote` |

### `/api/follows`
| Méthode | Chemin |
|---|---|
| GET | `/api/follows/requests` |
| POST | `/api/follows/requests/:id/accept` |
| DELETE | `/api/follows/requests/:id` |
| GET | `/api/follows/status/:id` |
| GET | `/api/follows/suggestions` |
| POST | `/api/follows/suggestions/:id/dismiss` |
| PATCH | `/api/follows/me/privacy` |
| POST | `/api/follows/:id/block` |
| GET | `/api/follows/followers/:id` |
| GET | `/api/follows/following/:id` |
| POST/DELETE | `/api/users/:id/follow` |

### `/api/connections`
| Méthode | Chemin |
|---|---|
| GET | `/api/connections/suggestions` |
| GET | `/api/connections/interested` |
| GET | `/api/connections/requests` |
| GET | `/api/connections/companions` |
| POST | `/api/connections/:userId/request` |
| DELETE | `/api/connections/:userId` |
| POST | `/api/requests/:id/accept` |
| POST | `/api/requests/:id/decline` |
| POST | `/api/requests/:id/block` |

### `/api/explore`
| Méthode | Chemin |
|---|---|
| GET | `/api/explore` |

### `/api/culture-cards`
| Méthode | Chemin |
|---|---|
| GET | `/api/culture-cards?category=&limit=` |

### `/api/events`
| Méthode | Chemin |
|---|---|
| GET | `/api/events?lat&lon&radiusKm&days` |
| POST | `/api/events` |
| GET | `/api/events/:id` |
| POST | `/api/events/:id/rsvp` |
| DELETE | `/api/events/:id` |

### `/api/places` + `/api/admin/places`
| Méthode | Chemin |
|---|---|
| GET | `/api/places?lat&lon&radiusKm&category` |
| GET | `/api/places/mine` |
| POST | `/api/places` |
| DELETE | `/api/places/:id` |
| GET | `/api/admin/places?status` |
| POST | `/api/admin/places/:id/approve` |
| POST | `/api/admin/places/:id/reject` |

---

## Annexe B — Tests

### Integration (`backend/tests/integration`)
- `tribes.test.ts` — CRUD, adhésion, posts, votes, pin, modération, règles, rapports, sanctions, tri.
- `private-tribes.test.ts` — visibilité privée, demandes, fuite Explore.
- `tribe-flairs.test.ts` — flairs CRUD + post flair.
- `tribe-access-matrix.test.ts` — matrice d'accès tribu privée (incl. `/api/explore`).
- `account-tribe-succession.test.ts` — succession à la suppression de compte.
- `social.test.ts` — connexions (request/accept/companions/suggestions/block) + messages/love.
- `events.test.ts` — événements.
- `cultural-places.test.ts` — lieux.
- `place-reports.test.ts` — signalements lieux.
- `people-nearby-matrix.test.ts` — nearby/connexions/privacy.
- `notifications.test.ts` — notifications connexion.
- `location-review.test.ts` — confirme retrait `/api/connections/nearby`.
- `search.test.ts` — recherche users/tribes.
- `home-feed.test.ts`, `posts.test.ts`, `settings.test.ts` — adjacents.

### Unit (`backend/tests/unit`)
- `tribes/tribes.visibility.test.ts`, `tribes/tribes.sanctions.policy.test.ts`, `tribes/tribes.flairs.test.ts`
- `follows/follows.service.test.ts` — suggestions, accept/decline, privacy, block, dismiss.
- `users/account.tribes.test.ts` — `chooseTribeSuccessor`, `planTribeSuccession`.
- `events/events.policy.test.ts`
- `places/places.policy.test.ts`
- `web/web-tribe-access.test.ts`
- `web/event-form.test.ts`, `web/place-report.test.ts`, `web/map-state.test.ts`, `web/marker-diff.test.ts`, `web/geo-privacy.test.ts`, `web/latest-guard.test.ts`

**Non couverts** : `/api/explore` (agrégat), `/api/culture-cards`, hooks frontend connections.

---

## Annexe C — Fichiers frontend (communauté)

### Pages
- `myculturematch-web/src/pages/FollowsPage.tsx`
- `myculturematch-web/src/pages/ConnexionPage.tsx`
- `myculturematch-web/src/pages/NotificationsPage.tsx` (bannière follow requests)
- `myculturematch-web/src/pages/SettingsPage.tsx` (`ConnectionRow`)

### Composants Explore
- `myculturematch-web/src/components/explore/ExploreColumn.tsx`
- `myculturematch-web/src/components/explore/ExploreTribesTab.tsx`
- `myculturematch-web/src/components/explore/TribeCard.tsx`
- `myculturematch-web/src/components/explore/TribuDetailView.tsx`
- `myculturematch-web/src/components/explore/TribuSettingsView.tsx`
- `myculturematch-web/src/components/explore/CreateTribeModal.tsx` + `create-tribe/*`
- `myculturematch-web/src/components/explore/ExploreCategories.tsx`, `ExploreHeader.tsx`, `ExploreSearchResults.tsx`
- `myculturematch-web/src/components/explore/CultureCard.tsx` (non monté)
- `myculturematch-web/src/components/explore/ExploreConnectionsTab.tsx`, `ExploreImagesTab.tsx`, `ExploreLightbox.tsx` (morts)

### Composants Tribu
- `myculturematch-web/src/components/tribu/TribuHeader.tsx`, `TribuAbout.tsx`, `TribuPostCard.tsx`, `TribuRules.tsx`, `TribuMods.tsx`, `TribuFlairBar.tsx`, `FlairBadge.tsx`, `TribuJoinRequests.tsx`, `TribuPrivateNotice.tsx`

### Composants Connexions
- `myculturematch-web/src/components/connections/ConnectionsTabs.tsx`, `ConnectionsSearch.tsx`, `StatsHeader.tsx`
- `tabs/SuggestionsTab.tsx`, `InterestedTab.tsx`, `DemandesTab.tsx`, `CompagnonsTab.tsx`, `ConnectionsEmptyState.tsx`
- `UserCard.tsx`, `UserRow.tsx`, `CompanionCard.tsx`, `CompanionRow.tsx`, `RequestCard.tsx`, `RequestRow.tsx`
- `PeopleNearbyMapV2.tsx`, `EventCreateDialog.tsx`, `PlaceProposalDialog.tsx`, `PlaceReportButton.tsx`, `LocationAudienceSection.tsx`, `MapStateNotice.tsx`, `mapMarkers.ts`

### Composants Follows
- `myculturematch-web/src/components/follows/FollowButton.tsx`, `FollowRequestsBanner.tsx`, `SuggestionsCarousel.tsx`

### Services / Hooks / Stores / Types
- Services : `tribuService.ts`, `createTribeService.ts`, `followService.ts`, `connectionsService.ts`, `exploreService.ts`, `cultureCardsService.ts`
- Hooks : `useTribu.ts`, `useCreateTribe.ts`, `useExplore.ts`, `useFollows.ts`, `useConnections.ts`, `useConnectionsData.ts`
- Stores : `useConnectionsStore.ts`, `useAppStore.ts` (`selectedTribeId`, `joinTribe` local-only), `useUIStore.ts`
- Types : `types/tribu.ts`, `types/explore.ts`, `types/createTribe.ts`, `stores/useConnectionsStore.ts` (`ConnectionUser`), `services/followService.ts`
- Lib : `lib/tribeAccess.ts`, `lib/eventForm.ts`, `lib/placeCategories.ts`, `lib/placeSearch.ts`, `lib/placeReport.ts`, `lib/router.ts`

---

## Annexe D — Docs référencées

### Specs / algorithmes
- `docs/EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md` (partiel)
- `docs/FRIENDSHIP_ALGORITHM.md` (partiel V1)
- `docs/RECOMMENDATION_MASTER.md`
- `docs/ARCHITECTURE.md`
- `docs/INDEX.md`
- `docs/BACKLOG_USER_STORIES.md` (« M3 - Communauté »)
- `docs/AUDIT_TECHNIQUE_ALGORITHMES_2026-11-30.md`, `docs/AUDIT_FRONTEND_2026-11-30.md`
- `docs/PRIVACY_VISIBILITY_CONTROLS.md`, `docs/TRUST_SAFETY_FOUNDATION.md`
- `ALGO-culture-engine.md`

### Frontend
- `docs/frontend/01-ARCHITECTURE.md`, `02-FONCTIONNALITES-ETAT.md`, `04-API-INTEGRATION.md`, `05-ETAT-ET-GAPS.md`, `06-TESTS-ET-VERIFICATION.md`, `00-INDEX.md`

### Backend
- `backend/docs/api/endpoints.md`
- `backend/docs/architecture/modules.md`, `overview.md`, `data-flow.md`
- `backend/docs/database/schema.md`, `indexing.md`
- `backend/docs/algorithms/friendship.md`
- `backend/docs/decisions/adr-004-culture-engine.md`

---

## Conclusion

Les fonctionnalités communautaires sont **matures côté backend** pour les tribus, follows, connexions, événements et lieux. Les **principales lacunes** se situent côté **Explore** (adhésion non persistée, onglets morts, agrégat incomplet) et **Culture Cards** (mock non monté). Les tests sont solides pour les tribus/connexions mais manquent pour Explore et culture-cards.
