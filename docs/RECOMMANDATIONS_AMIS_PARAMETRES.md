# Paramètres des recommandations d’amis (Follow / Following)

> Document de travail — inventaire exhaustif des signaux qui doivent entrer (ou non) dans la recommandation de personnes à suivre.
> La seule relation sociale de la plateforme est `follow` / `following` / `followers`. Les anciens systèmes Connexion, Companion, Interested entre personnes et Friendship ont été supprimés ; le RSVP `interested` aux événements et le moteur Love restent intacts et indépendants.

## Périmètre et sources consultées

- Implémentation active :
  - `backend/src/modules/follows/follow-suggestion.*.ts` — moteur de suggestions : retrieval, filtres durs, features sûres, score, MMR/diversité, raisons et cache (`follow-suggestion.service.ts` : `getRankedFollowSuggestions()` ; `follow-suggestion.cache.ts` : `getCachedFollowSuggestions()`). La route `GET /api/follows/suggestions` (`backend/src/modules/follows/followsassistant.routes.ts`) appelle `getFollowSuggestions()` dans `backend/src/modules/users/users.service.ts`, qui n'est plus qu'un **wrapper historique** déléguant au cache du moteur (`getCachedFollowSuggestions`) ; l'ancien `suggestionScore()` n'existe plus dans le code.
  - `backend/src/modules/users/users.service.ts` — transitions follow (follow/unfollow, demandes, blocage, dismiss) et ce wrapper `getFollowSuggestions()`.
  - `backend/src/modules/users/match-score.ts` — score d’affinité valeurs / langues / pays.
  - `backend/src/modules/consent/consent.service.ts` et `consent.policy.ts` — découvrabilité, visibilité par champ, suivi mutuel.
  - `backend/src/modules/location/` — carte « People Nearby », Haversine, audience, ghost mode, flou.
  - `backend/src/modules/explore/explore.service.ts` — affinité tribus / intérêts.
  - `backend/src/modules/culture-engine/scoring.ts` — scores feed/culture réutilisables.
  - `backend/src/modules/events/events.policy.ts` — événements et RSVP.
  - `backend/src/infrastructure/database/schema.ts` — champs `users`, `follows`, `blocks`, `dismissed_suggestions`, `consent_settings`.
  - `backend/src/modules/workers/crons.ts` — cron `user.suggestions` (03 h).
- Spécifications :
  - `docs/FOLLOWS_ALGORITHM.md` (moteur de suggestions de follow : filtres durs, retrieval S1–S7, formule `F`, MMR, cache).
  - `docs/RECOMMENDATION_MASTER.md` (pipeline retrieval → ranking → reranking, feedback, feature store).
  - `docs/EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md`, `docs/FEED_RANKING_ALGORITHM.md`, `docs/love-algorithm/*` (uniquement pour isoler Love).
  - `backend/docs/algorithms/follows.md`, `backend/docs/algorithms/culture-engine.md`.

Légende utilisée dans les tableaux :

- ✅ **Implémenté** : présent dans le code aujourd’hui.
- ⚙️ **Partiel** : présent mais incomplet, non branché au ranking, ou disponible dans une autre surface.
- 📋 **À faire** : spécifié dans les documents mais non implémenté pour les suggestions de suivi.
- 🚫 **Interdit / sensible** : ne doit jamais entrer dans le score, ou uniquement sous contrôle de visibilité.

---

## 1. État actuel — ce qui produit réellement une suggestion aujourd’hui

### 1.1 `GET /api/follows/suggestions`

Chemin d'appel actuel :

1. `backend/src/modules/follows/follows.routes.ts` — `GET /follows/suggestions` appelle `getFollowSuggestions(userId)`.
2. `backend/src/modules/users/users.service.ts` — `getFollowSuggestions()` est un wrapper historique de trois lignes qui délègue à `getCachedFollowSuggestions()` (cache `follow-suggestion.cache.ts`) ; les anciennes étapes décrites ici avant le portage (200 relations lues dans `users.service.ts`, candidats amis-d'amis/nouveaux profils plafonnés à 30, tri `suggestionScore()`) ne décrivent plus le code.
3. `backend/src/modules/follows/follow-suggestion.service.ts` — `getRankedFollowSuggestions()` exécute le pipeline complet du moteur (retrieval `follow-suggestion.retrieval.ts`, filtres durs `follow-suggestion.filters.ts` / `follow-suggestion.eligibility.ts`, features sûres, score `follow-suggestion.scoring.ts`, reranking `follow-suggestion.mmr.ts`, DTO `follow-suggestion.dto.ts`).

Pour le détail du pipeline (filtres durs ordonnés, retrieval S1–S7, score et cache), voir [`docs/FOLLOWS_ALGORITHM.md`](FOLLOWS_ALGORITHM.md), qui fait foi — ce document ne recopie pas la formule.

### 1.2 Scores déjà calculés ailleurs (réutilisables)

| Signal | Fonction | Portée actuelle |
|---|---|---|
| Affinité valeurs (50) + langues (30) + pays (20), Jaccard | `computeMatchScore()` / `computeVisibleMatchScore()` (`users/match-score.ts`) | Carte People Nearby et listes de proches ; le pays est retiré du calcul s’il est masqué. |
| Cosinus vecteurs culturels, intérêts, fraîcheur, qualité, sécurité | `scoreFeed()` (`culture-engine/scoring.ts`) | Feed uniquement. |
| Score de tribus Explore : popularité + chevauchement intérêts/langues/valeurs, pénalité si déjà rejointe | `affinity()` (`explore.service.ts:52-58`) | Explore. |
| Distance Haversine, rayon 50 km, position obfusquée, distance en paliers | `getPeopleNearby()` (`location.service.ts:181-233`) | Carte. |
| Réciprocité, délai de réponse, initiation, sujets récurrents | `relationship-memory/*` | Analyse de conversations, non branchée aux suggestions. |

### 1.3 Feedback déjà persisté

- `POST /api/follows/suggestions/:id/dismiss` → table `dismissedSuggestions` (masquage définitif). ✅
- `POST /api/users/:id/follow` : `ACCEPTED` si profil public, `PENDING` si profil privé. ✅
- `POST /api/follows/requests/:id/accept`, `DELETE /api/follows/requests/:id` (refus). ✅
- `DELETE /api/users/:id/follow` (unfollow). ✅
- Blocage global conservé indépendamment des follows. ✅
- Rate-limit sur follow/accept/block (`follows.rate.ts`). ✅
- Cron `user.suggestions` recalcule les suggestions quotidiennement et **stocke** les listes pré-générées dans le cache `follows:suggestions:v2:<userId>` (TTL 86400 s, invalidation sur follow/unfollow/block/dismiss/changement de consentement). ✅ Voir `FOLLOWS_ALGORITHM.md` § Cache et préchauffage.

---

## 2. Inventaire complet des paramètres à prendre en compte

### A. Éligibilité — contraintes dures, avant tout score

| Paramètre | Rôle | État | Source |
|---|---|---|---|
| Soi-même exclu | Éviter l’auto-suggestion | ✅ | `getFollowSuggestions()` |
| Déjà suivi / demande en attente | Ne jamais reproposer une relation existante | ✅ | `acceptedIds`, `excluded` |
| Blocage dans un sens ou dans l’autre | Invisibilité totale | ✅ | `schema.blocks`, `blockedBetween()` |
| Suggestion masquée (`dismiss`) | Respect du feedback négatif explicite | ✅ | `dismissedSuggestions` |
| Profil consultable (`canViewProfile`) | Respecter `profileVisibility` + blocage + bannissement | ✅ | `viewableFieldsFor()` |
| Découvrabilité (`discoveryVisibility`) | Ne pas proposer quelqu'un qui refuse d'être découvert | ✅ | `discoverableFieldsFor()` branché sur les suggestions (filtre dur n°6, voir `FOLLOWS_ALGORITHM.md`) |
| Compte banni / suspendu | `bannedAt` non nul → exclusion | ✅ | `users.bannedAt`, `canDiscover()` (filtre dur n°5) |
| Âge / règles produit | Plateforme : `MIN_AGE = 16` ; Love : 18 ans | ✅ | `hardReject()` rejette tout âge inconnu ou < 16 (fail-closed) ; Love garde son seuil propre |
| Demande de suivi autorisée (`requestVisibility`) | Un profil peut refuser les demandes | ✅ | `requestVisibility` appliqué par `hardReject()` via `discoverableFieldsFor()` |
| Compte privé (`isPrivate`) | Autorisé, mais aboutit à `PENDING`, pas à un follow direct | ✅ | `followUser()` |
| Profil complété (`profileCompleted`) | Éviter les profils vides | ✅ | Nouveaux profils |
| Comptes suspects / reports / modération | Réduire ou supprimer l’exposition | 📋 | `safety`, `reports`, `moderation` |
| Mute / « afficher moins » / désabonnement | Feedback négatif fort | 📋 | `dismissedSuggestions` aujourd’hui trop limité |

### B. Graphe social — signal le plus fort aujourd’hui

| Paramètre | Rôle | État | Détail |
|---|---|---|---|
| Nombre de suivis mutuels (amis communs) | Signal principal | ✅ | Compté sur le 2ᵉ degré, max 500 lignes |
| Saturation du score d’amis communs | Éviter qu’un compte très connecté domine | ✅ | `graph = 1 - exp(-0.4 · min(mutual, 20))` |
| Identité du premier ami commun | Explication « Suivi(e) par @… » | ✅ | `mutualUsername`, `buildReasons()` |
| Suivi mutuel (ami confirmed) | Définit l’audience « amis » et le partage de position | ✅ | Intersection `following ∩ followers` |
| Amis d’amis | Audience `friends_of_friends` et source de candidats | ✅ | `friendsOfFriendsIds()` |
| Popularité (`followersCount`) | Critère secondaire | ✅ | `logPopularity = clamp01(log1p(n)/log1p(10000))` |
| Popularité plafonnée / normalisée | Éviter l'écrasement des nouveaux profils | ✅ | Plafond à `n = 10000`, saturé au-delà (`logPopularity`) |
| Réciprocité follow | Un bon candidat doit aussi vouloir me suivre | 📋 | `sqrt(A→B × B→A)` (Love le fait déjà) |
| Graphe hétérogène (User→Tribe/Language/Topic/Content) | Retrieval et embeddings | 📋 | GraphSAGE / LightGCN / SocialLGN en V2 |

### C. Profil explicite, culture et intention

Tous ces champs existent dans `users` (`schema.ts:29-64`) et sont collectés à l’onboarding ou dans le panneau droit.

| Paramètre | Usage recommandé | État | Gardes-fous |
|---|---|---|---|
| `values` (max 12) | Similarité d’intérêts / valeurs, Jaccard pondéré | ⚙️ | Déjà dans `computeMatchScore()` et `scoreFeed()` |
| `languages` | Avoir une langue commune, explicabilité | ⚙️ | Idem, poids 30 dans `computeMatchScore()` |
| `criteria` (max 13) | Préférences déclarées de relation | 📋 | À normaliser comme les valeurs |
| `intention` (`dating`, `friendship`, `networking`, `marriage`, `mentorship`) | Compatibilité d’objectif | 📋 | Ne pas mélanger `friendship` et `dating` |
| `seeking` (`friendship`, `love`, `companionship`, `mentorship`, `cultural`) | Filtrer les personnes qui cherchent le même type de lien | 📋 | `companionship` ici est une intention d’onboarding, **pas** l’ancien système Companion supprimé |
| `preference`, `diaspora`, `familyQuiz` | Affinité culturelle, chemins de découverte | 📋 | Valeurs libres ; normaliser avant comparaison |
| `roots` : pays, région, village, ethnie | Contexte culturel / explicabilité | 🚫 | **Ethnie et région exclues du score** (donnée sensible déductible). Affichage seulement si visibilité autorisée |
| `country` (origine) | Similarité culturelle | ⚙️ | Poids 20 , retiré si `countryVisibility` le masque |
| `residenceCountry/Region/City/Source/DetectedAt` | Résidence réelle, distincte des origines | 🚫 | Inférée par IP ; ne doit pas être déduite ni exposée sans consentement |
| `situation` (11 options) | Compatibilité de situation amoureuse | 📋 | Sujet à `relationshipStatusVisibility` ; l’utilisateur choisit **uniquement** son statut, sans partenaire |
| `bio`, `occupation`, `socialLinks` | Complétude, sujets de conversation | ⚙️ | `bio` alimente déjà la qualité du feed ; pas de score social pour l’instant |
| `level`, `glow`, `xp`, `postsCount`, `culturesCount`, `tribesCount` | Activité / gamification | 🚫 | Ne pas utiliser comme proxy de popularité ou de valeur humaine |
| `profileCompleted`, nombre de champs renseignés | Cold start et confiance du score | ⚙️ | Déjà filtre pour les nouveaux profils |

### D. Géographie — à traiter avec le plus de précautions

| Paramètre | Rôle | État | Détail |
|---|---|---|---|
| `latitude`, `longitude` (position stockée de l’utilisateur) | Origine du calcul, jamais un paramètre de requête | ✅ | `getPeopleNearby()` |
| Rayon de proximité | 50 km | ✅ | `NEARBY_RADIUS_KM = 50` |
| Distance Haversine | Distance réelle calculée côté serveur, jamais renvoyée | ✅ | `haversineKm()` |
| Bounding box indexé | Pré-filtre SQL | ✅ | `boundingBox()` ; index `people-nearby-hardening.sql` |
| Position obfusquée + précision | `obfuscatePosition()`, `precision` (`approximate`/`exact`) | ✅ | Évite la trilatération |
| Distance en paliers | 1 km sous 10 km, 5 km au-delà | ✅ | `coarseDistanceKm()` |
| `locationSharingEnabled` | Opt-in global | ✅ | Sans lui, aucun résultat |
| `user_location_settings.visibility` | `nobody`/`friends`/`friends_of_friends`/`nearby`/`everyone` | ✅ | Défaut : `friends` |
| `audienceMode` (`default`/`selected`/`except`), `locationAudience` | Liste blanche / liste noire | ✅ | `listedByIds` |
| `ghostMode`, `expiresAt` | Mode fantôme et expiration de position | ✅ | `shouldHideLocation()` |
| `showDistance`, `showActiveStatus` | Contrôle de ce qui est affiché | ✅ | `distanceKm`, `isActive` |
| `residenceCountry/Region/City` vs origines | Ne pas confondre résidence et racines | 🚫 | Résidence détectée par IP, non exposée par défaut |
| Fuseau horaire / heure locale | « Pourquoi maintenant ? » | 📋 | Non stocké ; à déduire prudemment de la résidence déclarée |
| Distance → affinité douce | `exp(-d/25)` si localisation autorisée et `d ≤ 50 km`, sinon terme absent | ✅ | Implémenté dans `follow-suggestion.operators.ts` (`geoAffinity`) ; la distance n'est pas exposée au client |
| Diversité géographique | `max_same_city` dans le top 20 | ✅ | Plafonds `sameCity: 3` / `unknownCity: 6` du reranking MMR |

### E. Activité, conversations et temps

| Paramètre | Rôle | État | Détail |
|---|---|---|---|
| `createdAt` du compte | Nouveaux profils, cold start, âge du compte | ✅ | Source des « nouveaux profils » |
| `lastLoginAt`, `locationUpdatedAt`, `updatedAt` | Activité récente | ⚙️ | `isActive` sur la carte (fenêtre 120 s) |
| `postsCount`, participation aux tribus | Activité contextuelle | ⚙️ | Explore et feed |
| Même événement / même RSVP | Signal contextuel fort | ⚙️ | `events`, `RSVP_STATUSES = going/interested` ; le RSVP `interested` est conservé |
| Délai médian de réponse, taux de réponse | Communication fit | 📋 | `relationship-memory` |
| Équilibre de participation, initiation | Réciprocité réelle | 📋 | `balance = min(P_A,P_B)/max(P_A,P_B)` |
| Sujets récurrents, phase de conversation | Compréhension des centres d’intérêt | 📋 | `relationship-memory.v2` |
| Décroissance temporelle des intérêts | `w(t) = exp(-λ·Δt)`, court / moyen / long terme | 📋 | `RECOMMENDATION_MASTER.md` |
| Fraîcheur de la suggestion | Éviter de resservir la même liste | ✅ | Cache Redis `follows:suggestions:v2:<userId>` (900 s à la demande / 86400 s au cron) avec index inverse |

### F. Qualité, sécurité, confidentialité

| Paramètre | Rôle | État | Détail |
|---|---|---|---|
| Blocage global | Filtre dur dans les deux sens | ✅ | Conservé intact |
| `bannedAt`, statut modération | Exclusion | ⚙️ | Présent dans `canDiscover()` |
| `posts.status = flagged` | Tolérance zéro dans le score feed | ✅ | `safetyFilter()` |
| Signalements reçus / émis | Trust score interne séparé | 📋 | Ne jamais afficher comme « valeur humaine » |
| Comptes fake / doublons / quota | Anti-abus | 📋 | Rate limits déjà sur follow/accept/block |
| `discoveryVisibility`, `requestVisibility`, `contactVisibility` | Consentement à être découvert / contacté | ✅ | `consent_settings` |
| `profileVisibility`, `photosVisibility`, `countryVisibility`, `relationshipStatusVisibility` | Visibilité par champ | ✅ | `fieldAccess()` |
| Application des filtres **avant** le score | Empêcher qu’un score trahisse un champ masqué | ✅ | `computeVisibleMatchScore()` retire le pays masqué |
| Ethnie, région, résidence IP | Données sensibles | 🚫 | Exclues du score et des explications |
| Love | Moteur réciproque distinct, majeur 18 ans | 🚫 | Aucune conversion automatique d’un ami en prospect Love |

### G. Diversité, exploration et exposition

| Paramètre | Rôle | État | Détail |
|---|---|---|---|
| MMR | `MMR(x) = λ·Rel(x) − (1−λ)·max Sim(x,S)` | ✅ | `mmrSelect()`, λ = 0.75, glouton déterministe |
| `max_same_city`, `max_same_community`, `sameConnector` | Plafonds de diversité du reranking (même ville 3, ville inconnue 6, tribu principale 4, connecteur commun 8) | ✅ | `CAPS` et `allowed()` dans `follow-suggestion.mmr.ts` |
| Sérendipité | 2 places sur 20 réservées à des profils inattendus mais plausibles (`F ≥ 0.2`) | ✅ | `mmrSelect()` : réserve 2 slots, puis comble avec les réguliers si aucun candidat S7 ne qualifie |
| Exploration / contextual bandits | Tester de nouveaux candidats | 📋 | Une fois le volume de feedback suffisant |
| Fatigue / répétition / déjà vu | Ne pas resservir la même suggestion | ⚙️ | `dismiss` existe, la fatigue non |
| Fairness d’exposition | Ne pas favoriser seulement les déjà populaires | 📋 | Plafonnement, normalisation par cohorte |
| Objectif réel | « follow significatif » : follow conservé, premier message, réponse, conversation durable, absence de report/block | ✅ | Pas CTR / sessions / nombre de follows brut (`FOLLOWS_ALGORITHM.md` § Feedback et mesure) |

### H. Feedback et apprentissage

Événements à instrumenter (taxonomie dans `docs/ANALYTICS_EVENTS.md`, actuellement **non instrumentés**) :

```text
impression → profile_open → follow → accept / decline
→ first_message_sent → first_message_replied
→ conversation_qualified → conversation_active
→ dismiss / unfollow / mute / block / report
```

Poids indicatifs : `save > long_read > like`, `comment > click > impression`, `explicit_follow > accidental_view`. Un signal négatif fort (block/report/dismiss) doit réduire immédiatement la probabilité de répétition.

Apprentissage possible : paires `(user, candidat_positif, candidat_négatif)` et loss BPR `L = -log σ(score_positif - score_négatif)`.

### I. Contexte et explications

| Paramètre | Rôle | État |
|---|---|---|
| « Pourquoi cette personne ? » | Raison issue des features réellement utilisées | ✅ | `buildReasons()` : graphe, valeurs, langue, tribu, pays visible, événement, proximité |
| « Pourquoi maintenant ? » | Activité récente, événement commun, proximité | ⚙️ | Terme `activity` et raisons associées ; pas de libellé horodaté |
| Format des raisons | « intérêts communs », « même langue », « amis en commun », « même événement » | ✅ | 2 raisons maximum, `reason` = première raison scorée |
| Ne jamais inventer une raison | Règle absolue | ✅ | Aucune raison sur terme absent/masqué/< 0.2 ; `createdAt` n'est pas une raison |

---

## 3. Score implémenté — voir `FOLLOWS_ALGORITHM.md`

> **Implémenté.** La formule complète, exacte et à jour est définie dans [`docs/FOLLOWS_ALGORITHM.md`](FOLLOWS_ALGORITHM.md) § Score de suggestion : moyenne pondérée `F` (interest 0.20, culture 0.15, language 0.15, community 0.12, graph 0.10, geo 0.10, activity 0.08, communication 0.05 structurellement indisponible pré-follow (ABSENT, renormalisé), completeness 0.05), termes absents **neutralisés**, `interest`/`culture` en Jaccard pondérés, `geo = exp(-d/25)` uniquement si autorisé et `d ≤ 50 km`, `graph = 1 - exp(-0.4·min(mutual,20))`, MMR `0.75·F - 0.25·maxSim` avec plafonds de diversité et sérendipité 2/20 (`F ≥ 0.2`). Ce §3 ne duplique plus la formule : en cas d'écart, `FOLLOWS_ALGORITHM.md` fait foi.

Contraintes de calcul (rappel) :

- scores partiels calculés avec les **mêmes normalisations** que `match-score.ts` (minuscule, sans accents, Jaccard) ;
- dimensions absentes chez l’un des deux profils : **neutralisées**, pas pénalisées ;
- aucune dimension comparable → pas de score ;
- ethnie / région / résidence IP jamais dans le score ni dans les raisons, même si présentes en base ;
- si le pays est masqué, `countryEq` est absent **avant** le calcul (`computeVisibleMatchScore()`) ;
- la situation amoureuse n’est utilisée que si `relationshipStatusVisibility` l’autorise, et uniquement comme statut (aucun partenaire saisi).

---

## 4. Pipeline recommandé

```text
1. RETRIEVAL (plusieurs sources, jamais une seule)
   follows 2e degré | nouveaux profils | tribus | langues/valeurs
   | proximité autorisée | événements | retrieval sémantique | exploration

2. ELIGIBILITY (filtres durs, avant tout score)
   self | déjà suivi | block | dismiss | ban | discoveryVisibility
   | profileVisibility | requestVisibility | âge | opt-in géographique

3. LIGHT RANKER
   score pondéré léger (formule §3) sur quelques centaines de candidats

4. HEAVY RANKER
   embeddings / graphe / relationship memory sur les meilleurs candidats

5. RERANK
   MMR + diversité + sérendipité + fairness + fatigue + contraintes surface

6. EXPLICATION
   raisons dérivées des features utilisées uniquement

7. EVENTS
   impression / profile_open / follow / accept / decline / message / block…

8. MONITORING
   taux d’acceptation, premier message, réponse, report/block, diversité, latence
```

Le cron `user.suggestions` pré-génère et **stocke** les listes dans le cache `follows:suggestions:v2:<userId>` (TTL 86400 s), avec invalidation immédiate sur follow/unfollow/block/dismiss/changement de consentement. ✅

---

## 5. Écarts prioritaires

| Priorité | Écart | Action minimale |
|---|---|---|
| P0 | ~~Les suggestions n'utilisent que graphe + popularité~~ ✅ résolu | Score pondéré `F` + filtres `discoverableFieldsFor()` / `requestVisibility` branchés (voir `FOLLOWS_ALGORITHM.md`) |
| P0 | Aucune instrumentation d’impression / acceptation / message | Créer `product_events` et `POST /api/analytics/event` |
| P0 | ~~Données sensibles : à centraliser avant scoring~~ ✅ résolu | `SafeProfile` + `toSafeFeatures()` : projection structurelle avant tout score et toute raison |
| P1 | ~~Pas de diversité / MMR~~ ✅ résolu | MMR `0.75·F - 0.25·maxSim` + plafonds `CAPS` sur le top 20 |
| P1 | ~~Popularité linéaire~~ ✅ résolu | `logPopularity = clamp01(log1p(n)/log1p(10000))` |
| P1 | ~~Saturation des amis communs absente~~ ✅ résolu | `graph = 1 - exp(-0.4·min(mutual,20))` |
| P1 | ~~Amis d’amis plafonnés à 500 lignes sans tri~~ ✅ résolu | S1 triés avant plafonnement, 500 → 200 |
| P1 | ~~Cron inutile~~ ✅ résolu | Suggestions pré-générées stockées (`follows:suggestions:v2`, 86400 s au cron ; 900 s à la demande) |
| P2 | ~~Terme `communication` défini mais non branché~~ ✅ clarifié : indisponibilité structurelle pré-follow | Le terme reste **ABSENT** : les candidats 2ᵉ degré ne sont pas encore suivis, donc aucune conversation A↔B n'existe au moment de la suggestion ; `relationship_memories` est indexée par `conversation_id` (pas par paire) et `love_matches` relève du domaine Love séparé. Poids renormalisé sur les 8 autres termes. Ne brancher que si une source par paire réelle, bornée et autorisée apparaît (preuve détaillée : `FOLLOWS_ALGORITHM.md` § Termes) |
| P2 | Pas de bandits / learning-to-rank | BPR puis contextual bandits |
| P2 | ~~Ancien vocabulaire d'amitié dans le doc moteur~~ ✅ résolu | Doc moteur renommé `FOLLOWS_ALGORITHM.md`, réconcilié avec ce document |

---

## 6. Règles à ne jamais enfreindre

1. Follow / Following / Followers = **seule** source de vérité sociale.
2. Blocage, conversations/messages, notifications générales et RSVP `interested` aux événements sont conservés.
3. Love n’est jamais modifié : moteur réciproque séparé, consentement propre, majeur 18 ans, aucune conversion automatique depuis une suggestion d’ami.
4. Aucune compatibilité avec les anciennes routes Friendship / Connections.
5. Aucune donnée sensible (ethnie, région, résidence IP, situation masquée, position masquée) ne doit être déductible d’un score ou d’une explication.
6. Les filtres de confidentialité s’appliquent **avant** le scoring, pas après.
7. Ne pas optimiser CTR / durée de session / nombre brut de follows : optimiser une relation amicale réelle et sûre.
8. Toute raison affichée doit provenir d’une feature réellement utilisée.
9. Aucun texte de l’interface n’est bloqué à la sélection (`select-none` interdit).
10. Toute nouvelle pondération doit être testable et réversible (micro-commit, tests unitaires des fonctions pures).

---

## 7. Références

- `docs/FOLLOWS_ALGORITHM.md` — moteur implémenté : filtres durs ordonnés, retrieval S1–S7, formule `F` exacte, MMR/diversité, cache, feedback.
- `docs/RECOMMENDATION_MASTER.md` — pipeline multi-étapes, feature store, explicabilité, mesure.
- `docs/EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md` — graphe culturel, diversité, découverte.
- `docs/FEED_RANKING_ALGORITHM.md` — qualité, sécurité, anti-addiction.
- `docs/ANALYTICS_EVENTS.md` — taxonomie des événements et KPI.
- `docs/love-algorithm/08-safety-fairness-and-privacy.md` — fairness et confidentialité (à lire pour isoler Love, pas pour fusionner les moteurs).
- `backend/docs/algorithms/follows.md` — règles Follow/Following actives.
- Instagram Explore recommendations (2023), Covington et al. YouTube Recommendations (RecSys 2016), Kunaver & Požrl (diversity 2017), Palomares et al. (reciprocal recommendation).
