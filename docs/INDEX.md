# Index central — Documentation My Culture Match

> **Vision commune.** Ce fichier est l'index unique de la documentation du dépôt (92 fichiers Markdown, hors `node_modules/`, `.claude/`, `.git/`).  
> **Date de consolidation :** 29 novembre 2026.  
> **Source de vérité technique :** `README.md` → `docs/ARCHITECTURE.md` → `backend/docs/README.md` → spécifications métier. En cas de conflit, **le code fait foi** (voir §4).  
> **Vérification des liens :** `npm run docs:check` (92 documents, aucun lien cassé au 29/11/2026).

---

## 0. Légende de statut

| Statut | Signification |
|---|---|
| **impl** | Décrit une fonctionnalité livrée et vérifiable dans le code |
| **partial** | Partiellement livré ; mélange d'implémenté et de cible |
| **spec** | Cible de conception, **non** implémentée — ne pas lire comme livré |
| **audit** | Rapport d'audit daté, registre de risques — pas une spécification courante |
| **obsolete-risk** | Contient des affirmations démenties par le code ; à corriger |

**Catégories :** `arch` architecture · `fe` frontend · `be` backend · `algo` algorithme · `spec` spécification produit · `aud` audit · `ops` opérations · `skill` conventions agent.

---

## 1. Ordre de lecture recommandé (nouveau développeur)

1. `README.md` — démarrage, stack, limites connues.
2. `docs/ARCHITECTURE.md` — architecture réelle (backend, web, infra, CI).
3. `backend/docs/README.md` — onboarding backend (1 jour).
4. `docs/MIGRATIONS.md` — convention des migrations Drizzle écrites à la main.
5. `CLAUDE.md` — commandes, pièges, architecture backend/web.
6. Selon le sujet : `docs/frontend/00-INDEX.md`, `docs/love-algorithm/00-README.md`, `docs/RECOMMENDATION_MASTER.md`.

---

## 2. Inventaire complet par cluster

### 2.1 Racine (10)

| Fichier | Titre | Cat | Statut | Notes |
|---|---|---|---|---|
| `README.md` | My Culture Match | index | impl | Entrée canonique ; indexe ~28 docs |
| `CLAUDE.md` | CLAUDE.md | skill | partial | Commandes, archi ; à jour sur auth maison |
| `stack.md` | Stack Backend | be | partial | Réserves sur frontend et MinIO |
| `ALGO-culture-engine.md` | Culture Engine — Spécification | algo | partial | V1 scoring implémenté ; le reste cible |
| `SKILL_web.md` | React Web — Règles de production | skill | impl | Conventions web |

| `skill.md` | *(sans titre)* | skill | partial | **Orphelin** (aucun index) |
| `skill-refractory.md` | *(sans titre)* | skill | impl | Architecture propre |
| `SKILL-audit-fonctionnel-ultra-complet.md` | Audit fonctionnel ultra-complet | aud | obsolete-risk | **Obsolète** (bandeau en tête) : décrit les anciennes Connexions/UI supprimées comme cible ; remplacé, pour les follows, par `docs/FOLLOWS_ALGORITHM.md` |
| `myculturematch-web/README.md` | My Culture Match — Web | fe | impl | Setup workspace web |

### 2.2 `docs/` — architecture, audits, spécifications (26)

| Fichier | Titre | Cat | Statut | Notes |
|---|---|---|---|---|
| `docs/ARCHITECTURE.md` | Architecture — My Culture Match | arch | partial | Vérité as-built ; comptages à rafraîchir |
| `docs/DOCUMENTATION_AUDIT.md` | Audit — Architecture & Documentation | aud | audit | Meta-audit 27-28/11 |
| `docs/AUDIT_360_PRE_PRODUCTION_2026-11-27.md` | Audit 360 | aud | audit | Verdict NO-GO daté |
| `docs/MY_CULTURE_MATCH_AUDIT_ROADMAP.md` | Audit produit, technique et roadmap | aud | audit | 780 lignes |
| `docs/PLAN_ISSUES_2026-11-27.md` | Plan de travail | aud/ops | partial | Suivi PR #63–#89 |
| `docs/MIGRATIONS.md` | Migrations de base de données | ops | impl | Convention main écrite |
| `docs/F11_CONTENU_SUR_LA_CARTE.md` | F11 — Contenu sur la carte | spec | obsolete-risk | Lots livrés (places/events) |
| `docs/CHAT_V2.md` | Chat V2 | spec | impl | Migration 0016 |
| `docs/CONSENT_TRUST_SAFETY.md` | Consent & Trust & Safety | spec | impl | `modules/consent` |
| `docs/TEMPORAL_MESSAGES.md` | Messages temporels | spec | impl | Migrations 0018/0019 |
| `docs/EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md` | Explore, Culture & Community | algo | partial | V1.5 livrée via ADR-007 ; events additifs |
| `docs/FEED_RANKING_ALGORITHM.md` | Feed Ranking Engine | algo | spec | V1 = Redis ZSET ; signal communauté ADR-007 derrière flag |
| `docs/FOLLOWS_ALGORITHM.md` | Follows Recommendation Engine | algo | impl | Score pondéré `F`, retrieval S1–S7, MMR ; inventaire des paramètres : `docs/RECOMMANDATIONS_AMIS_PARAMETRES.md` |
| `docs/LOVE_CONVERSATIONAL_MATCHMAKING.md` | Love — Conversational Matchmaking | spec | partial | Couche conversation uniquement ; formules = autorité `love-algorithm/02` |
| `docs/RECOMMENDATION_MASTER.md` | Recommendation Intelligence Master Plan | spec | spec | N'indexe pas ses 4 frères |
| `docs/RECOMMENDATION_MATH.md` | Recommendation Mathematics & Models | algo | spec | Orphelin |
| `docs/RECOMMENDATION_EVENTS_FEATURE_STORE.md` | Recommendation Events & Feature Store | algo | spec | Orphelin |
| `docs/RECOMMENDATION_EVALUATION.md` | Recommendation Evaluation | algo | spec | Orphelin |
| `docs/RECOMMENDATION_SAFETY_FAIRNESS.md` | Recommendation Safety, Privacy & Fairness | algo | spec | Orphelin |
| `docs/RELATIONSHIP_MEMORY_MASTER.md` | Relationship Memory — Master | spec | partial | Core implémenté |
| `docs/RELATIONSHIP_MEMORY_V2.md` | Relationship Intelligence V2 | spec | partial | Boîte à souvenirs 0017 |
| `docs/RELATIONSHIP_MEMORY_DATA_MODEL.md` | Relationship Memory — Data Model | be/spec | impl | Orphelin |
| `docs/RELATIONSHIP_MEMORY_API.md` | Relationship Memory — API Contract | spec | impl | — |
| `docs/RELATIONSHIP_MEMORY_ALGORITHMS.md` | Relationship Memory — Algorithms | algo | partial | — |
| `docs/RELATIONSHIP_MEMORY_ISSUES.md` | Relationship Memory — Issues | aud | partial | Backlog ouvert |
| `docs/RELATIONSHIP_FUTURE_FEATURES.md` | Relationship Future Features | spec | spec | Explicitement pré-implémentation |

### 2.3 `docs/frontend/` (8)

| Fichier | Titre | Cat | Statut | Notes |
|---|---|---|---|---|
| `docs/frontend/00-INDEX.md` | Documentation frontend | aud | impl | Index web ; non lié depuis README racine |
| `docs/frontend/01-ARCHITECTURE.md` | 01 — Architecture frontend | fe | impl | History API router |
| `docs/frontend/02-FONCTIONNALITES-ETAT.md` | 02 — Fonctionnalités et état réel | aud | partial | Snapshot as-built |
| `docs/frontend/03-AUTH-SECURITE.md` | 03 — Auth et sécurité | aud | obsolete-risk | Token mémoire (plus localStorage) |
| `docs/frontend/04-API-INTEGRATION.md` | 04 — Intégration API | fe | impl | — |
| `docs/frontend/05-ETAT-ET-GAPS.md` | 05 — État de production, dettes | aud | partial | Pas de tests unitaires web |
| `docs/frontend/06-TESTS-ET-VERIFICATION.md` | 06 — Tests et vérification | fe/ops | impl | — |
| `docs/frontend/07-PLAN-CORRECTIFS-FRONTEND.md` | 07 — Plan de correctifs frontend | ops | obsolete-risk | Actions déjà faites ; orphelin |

### 2.4 `docs/love-algorithm/` (11) — cible

| Fichier | Titre | Cat | Statut |
|---|---|---|---|
| `docs/love-algorithm/00-README.md` | Love Match Engine — Architecture | spec | spec |
| `docs/love-algorithm/01-onboarding-and-features.md` | 01 — Onboarding, questions et Feature Store | spec | spec |
| `docs/love-algorithm/02-mathematical-scoring.md` | 02 — Modèle mathématique — **autorité unique des formules Love** | algo | partial | Implémenté derrière `LOVE_RANKER_V2` (défaut `off` = legacy en prod tant que l'env n'est pas basculé) ; migration `0045_love_events.sql` à appliquer au déploiement |
| `docs/love-algorithm/03-conversation-intelligence.md` | 03 — Intelligence conversationnelle | algo | spec |
| `docs/love-algorithm/04-reciprocal-graph.md` | 04 — Graphe relationnel | algo | spec |
| `docs/love-algorithm/05-learning-and-bandits.md` | 05 — Apprentissage continu | algo | spec |
| `docs/love-algorithm/06-distance-culture-and-values.md` | 06 — Distance, culture, valeurs | algo | spec |
| `docs/love-algorithm/07-astrology-optional.md` | 07 — Astrologie optionnelle | spec | spec |
| `docs/love-algorithm/08-safety-fairness-and-privacy.md` | 08 — Sécurité, consentement, équité | algo | spec |
| `docs/love-algorithm/09-evaluation-and-experiments.md` | 09 — Évaluation | algo | spec |
| `docs/love-algorithm/10-implementation-roadmap.md` | 10 — Roadmap d'implémentation | ops/spec | spec |

### 2.5 `backend/docs/` (30)

| Fichier | Titre | Cat | Statut | Notes |
|---|---|---|---|---|
| `backend/docs/README.md` | Documentation Backend | be | partial | Indexe 9/30 |
| `backend/docs/architecture/overview.md` | Architecture — Vue d'ensemble (C4) | be | partial | Mentionne mobile futur |
| `backend/docs/architecture/modules.md` | Modules | be | partial | Omets places/events/consent/safety/explore |
| `backend/docs/architecture/data-flow.md` | Flux de données | be | impl | — |
| `backend/docs/architecture/websocket.md` | WebSocket — Architecture | be | impl | — |
| `backend/docs/api/endpoints.md` | API — Endpoints | be | partial | Non exhaustif |
| `backend/docs/api/errors.md` | API — Erreurs | be | impl | — |
| `backend/docs/api/websocket-events.md` | WebSocket — Événements | be | impl | — |
| `backend/docs/database/schema.md` | Base de données — Schéma | be | partial | Manque 0020–0033 |
| `backend/docs/database/migrations.md` | Base de données — Migrations | be | obsolete-risk | Contredit la convention main écrite |
| `backend/docs/database/indexing.md` | Base de données — Indexation | be | impl | — |
| `backend/docs/security/auth.md` | Sécurité — Authentification | be | impl | — |
| `backend/docs/security/rate-limiting.md` | Sécurité — Rate Limiting | be | impl | — |
| `backend/docs/security/rbac.md` | Sécurité — RBAC | be | impl | — |
| `backend/docs/security/threat-model.md` | Sécurité — Modèle de menace | be | partial | À jour sur les findings 28/11 |
| `backend/docs/algorithms/culture-engine.md` | Algorithmes — Culture Engine (V1) | algo | impl | Lien relatif cassé vers `ALGO-culture-engine.md` |
| `backend/docs/algorithms/feed.md` | Algorithmes — Feed | algo | impl | — |
| `backend/docs/algorithms/follows.md` | Algorithmes — Follow / Following | algo | impl | — |
| `backend/docs/algorithms/love.md` | Algorithmes — Love | algo | impl | Pointeur court vers l'autorité `docs/love-algorithm/02-mathematical-scoring.md` (source unique des formules) ; état réel du flag V2 (défaut `off`) |
| `backend/docs/scalability/roadmap.md` | Scalabilité — Roadmap | ops | partial | Cible |
| `backend/docs/scalability/feed.md` | Scalabilité — Feed | ops/algo | partial | — |
| `backend/docs/scalability/sharding.md` | Scalabilité — Sharding | ops | spec | Cible |
| `backend/docs/decisions/adr-001-database.md` | ADR-001 — Neon + Drizzle | be | impl | — |
| `backend/docs/decisions/adr-002-ids.md` | ADR-002 — UUID v7 | be | impl | — |
| `backend/docs/decisions/adr-003-feed.md` | ADR-003 — Fanout push | be | impl | — |
| `backend/docs/decisions/adr-004-culture-engine.md` | ADR-004 — Pure functions | be | impl | — |
| `backend/docs/decisions/adr-005-websocket.md` | ADR-005 — socket.io + Redis | be | impl | — |
| `backend/docs/decisions/adr-006-minio.md` | ADR-006 — MinIO | be | obsolete-risk | Image prod non publiée |
| `backend/docs/decisions/adr-007-community-recommendation.md` | ADR-007 — Recommandation de communauté | algo | impl | Autorité unique des formules C/Q/MMR et du signal feed |
| `backend/docs/decisions/adr-008-feed-post-recommendation.md` | ADR-008 — Recommandation de posts | algo | impl | Autorité V1.5 du feed : retrieval ~300, scoreFeed + signal, rerank, budgets |
| `backend/docs/algorithms/search.md` | Algorithmes — Recherche | algo | impl | Meilisearch posts avec fallback ILIKE ; users/tribus différés |
| `backend/docs/decisions/adr-009-messages-ranking.md` | ADR-009 — Classement Messages | algo | impl | Score borné derrière flag, exclusions blocage |
| `backend/docs/observability/monitoring.md` | Observabilité & Monitoring | ops | impl | — |
| `backend/docs/operations/deploy.md` | Déploiement & Ops | ops | partial | Prod manuel |

### 2.6 `loop/` (7)

| Fichier | Titre | Cat | Statut | Notes |
|---|---|---|---|---|
| `loop/00-LISEZ-MOI.md` | La boucle universelle | skill | impl | Référence `PROMPT_AUDIT.md` absent |
| `loop/LANCEMENT-BOUCLE.md` | LANCEMENT-BOUCLE.md — Prompt maître | skill | impl | — |
| `loop/program.md` | program.md — Consignes | skill | partial | Champs `[à remplir]` |
| `loop/verificateur-01-audit-technique.md` | verificateur-01 | skill | impl | — |
| `loop/verificateur-02-securite.md` | verificateur-02 | skill | impl | — |
| `loop/verificateur-03-frontend-qa.md` | verificateur-03 | skill | impl | — |
| `loop/experiments.md` | experiments.md — Mémoire | skill | obsolete-risk | Baseline mentionne Expo SDK 54 |

---

## 3. Contradictions doc ↔ code (résumé)

| # | Affirmation obsolète | Réalité | Fichiers |
|---|---|---|---|
| C1 | Routeur « par hash » | History API sans `#` | `CLAUDE.md:58`, `DOCUMENTATION_AUDIT.md:36`, `PLAN_ISSUES_2026-11-27.md:57` |
| C2 | `package.json` name = `react-example` | Renommé `myculturematch-web` | `ARCHITECTURE.md:95`, `DOCUMENTATION_AUDIT.md:120` |
| C3 | `stack.md` dit « Better Auth » | Auth maison `jose` | `ARCHITECTURE.md:145` (ligne obsolète) |
| C4 | Comptages (27 modules, 21 hooks, 27 services, 5 pages, 20 dirs) | 31 modules, 23 hooks, 26 services, 8 pages, 17 dirs | `ARCHITECTURE.md:19,99,101-102`, `frontend/00-INDEX.md:8` |
| C5 | F11 « Lot 3 à faire / aucun modèle de lieu » | `modules/places`, `modules/events`, migration 0030 | `docs/F11_CONTENU_SUR_LA_CARTE.md:3,10` |
| C6 | Migrations générées par `drizzle-kit` | Écrites à la main, snapshots arrêtés à 0010 | `backend/docs/database/migrations.md:9,35` |
| C7 | `[App mobile (futur)]` | Mobile retiré | `backend/docs/architecture/overview.md:7` |
| C8 | Token en `localStorage` | Mémoire uniquement | `docs/frontend/03-AUTH-SECURITE.md:8,17` |
| C9 | `@google/genai` | Retiré (envPrefix VITE_) | `docs/frontend/01:12`, `03` |
| C10 | `api/endpoints.md` « exhaustif » | Manque places/events/consent/safety/explore/temporal/relationship | `backend/docs/README.md:82` |
| C11 | Schéma DB incomplet | Manque 0020–0033 | `backend/docs/database/schema.md` |
| C12 | Baseline « Mobile : Expo SDK 54 » | Mobile retiré | `loop/experiments.md:13` |
| C13 | Référence `PROMPT_AUDIT.md` | Fichier absent | `loop/00-LISEZ-MOI.md` |
| C14 | Lien `ALGO-culture-engine.md` depuis `backend/docs/algorithms/` | Chemin relatif cassé | `backend/docs/algorithms/culture-engine.md` |

**Non-contradictions à ne pas traiter comme erreurs :** `BETTER_AUTH_SECRET` est le **vrai nom de variable d'environnement** (`backend/src/config/env.ts:27`) ; seul le **paquet** `better-auth` est absent. `BREVO_API_KEY` est bien requis par `env.ts`. Les migrations 0020–0033 n'ont pas été appliquées en production.

---

## 4. Doublons et chevauchements

- **Scoring culture/love/follows** : décrit dans au moins 4 corpus parallèles (`ALGO-culture-engine.md`, `backend/docs/algorithms/*`, `docs/*_ALGORITHM.md`, `docs/love-algorithm/*` + `RECOMMENDATION_*`). Autorités uniques : `docs/FOLLOWS_ALGORITHM.md` (follows), `docs/love-algorithm/02-mathematical-scoring.md` (Love), ADR-007 + `community.config.ts` (communauté).
- **Love** : `LOVE_CONVERSATIONAL_MATCHMAKING.md` fait doublon d'index avec `docs/love-algorithm/00-README.md`. Autorité unique des formules Love : `docs/love-algorithm/02-mathematical-scoring.md` (implémenté derrière `LOVE_RANKER_V2`, défaut `off`) ; `backend/docs/algorithms/love.md` n'est qu'un pointeur vers cette autorité.
- **Feed** : spec ML (`FEED_RANKING_ALGORITHM.md`) vs V1 Redis ZSET (`backend/docs/algorithms/feed.md`) — désambiguïsés pour la livraison par ADR-007 (V1.5 déterministe, bandits différés).
- **Mémoire relationnelle** : 7 documents pour un sous-système ; V2 supersède des parties du MASTER sans le dire.
- **Audits** : 4 audits datés 27-28/11 avec verdicts différents, non réconciliés.
- **Skills** : `skill.md`, `SKILL_web.md`, `skill-refractory.md` répètent les mêmes règles.
- **Migrations** : contradiction directe entre `docs/MIGRATIONS.md` (correct) et `backend/docs/database/migrations.md` (stale).

---

## 5. Orphelins (non référencés par aucun index)

`skill.md` · `docs/RECOMMENDATION_MATH.md` · `RECOMMENDATION_EVALUATION.md` · `RECOMMENDATION_EVENTS_FEATURE_STORE.md` · `RECOMMENDATION_SAFETY_FAIRNESS.md` · `docs/RELATIONSHIP_MEMORY_DATA_MODEL.md` · `docs/frontend/00-INDEX.md` (non lié depuis README) · `docs/frontend/07-PLAN-CORRECTIFS-FRONTEND.md` · 18 sous-docs de `backend/docs/` (architecture/data-flow, modules ; api/errors ; database/indexing, migrations ; security/rate-limiting, rbac, threat-model ; algorithms/feed, follows, love ; scalability/feed, sharding ; decisions/adr-002…adr-006) · `myculturematch-web/README.md` · `docs/love-algorithm/00-README.md` (atteignable seulement via lien de dossier).

---

## 6. Actions recommandées (par priorité)

### P0 — cohérence documentaire immédiate
1. Corriger les 3 affirmations « routeur par hash » (C1).
2. Rafraîchir `ARCHITECTURE.md` : `react-example` → renommé, comptages (C2, C4), ligne `stack.md` obsolète (C3).
3. Marquer `docs/F11_CONTENU_SUR_LA_CARTE.md` comme livré (C5).
4. Réécrire `backend/docs/database/migrations.md` selon la convention main écrite (C6).
5. Corriger `backend/docs/algorithms/culture-engine.md` (lien relatif) (C14).
6. Supprimer la référence à `PROMPT_AUDIT.md` dans `loop/00-LISEZ-MOI.md` (C13).

### P1 — centralisation des index
7. Lier les 4 `RECOMMENDATION_*` depuis `RECOMMENDATION_MASTER.md`.
8. Lister les 18 sous-docs manquants dans `backend/docs/README.md`.
9. Lier `docs/frontend/00-INDEX.md` depuis le README racine.
10. Lier `docs/love-algorithm/00-README.md` explicitement (pas seulement le dossier).
11. Rafraîchir `docs/frontend/03`, `07` (token mémoire, Gemini retiré, actions faites).

### P2 — réconciliation des audits et de la spécification
12. Fusionner ou croiser les 4 audits datés (`AUDIT_360`, `MY_CULTURE_MATCH_AUDIT_ROADMAP`, `PLAN_ISSUES`, `DOCUMENTATION_AUDIT`) en un registre unique de risques.
13. Désigner une autorité unique pour chaque formule de scoring (implémenté vs cible) et annoter `FEED_RANKING`, `FOLLOWS_ALGORITHM` (autorité follows, fait), `love-algorithm/02`, `RECOMMENDATION_MATH`.
14. Clarifier la supersession V2 → MASTER pour la mémoire relationnelle.

### P3 — hygiène
15. Donner un titre H1 à `skill.md` ou l'archiver.
16. Mettre à jour `loop/experiments.md` (retirer Expo SDK 54) et remplir `loop/program.md`.
17. Mettre à jour `backend/docs/architecture/overview.md` (retirer `[App mobile (futur)]`) et `modules.md`/`schema.md`/`endpoints.md` (ajouter places, events, consent, safety, explore, temporal, relationship, location).
18. Réévaluer `adr-006-minio.md` (stockage objet de prod).

---

## 7. Documents à ne pas lire comme preuve d'implémentation

Tout ce qui est marqué **spec** dans §2 : `RECOMMENDATION_*`, `love-algorithm/*`, `RELATIONSHIP_FUTURE_FEATURES`, `FEED_RANKING_ALGORITHM`, `EXPLORE_CULTURE_COMMUNITY_ALGORITHM`, `ALGO-culture-engine` (au-delà du V1), `F11` (lots déjà livrés), `SKILL_react_native.md`. `FOLLOWS_ALGORITHM.md` est **impl** (pas une spec).  
Les audits datés (`AUDIT_360_*`, `MY_CULTURE_MATCH_AUDIT_ROADMAP`, `PLAN_ISSUES_*`, `DOCUMENTATION_AUDIT`) sont des registres de risques, pas l'état courant.

---

## 9. Documents supprimés lors de la consolidation du 29/11/2026

Les fichiers suivants ont été retirés (réversibles via Git) car obsolètes, inutiles ou audits datés :

- `SKILL_react_native.md`
- `docs/F11_CONTENU_SUR_LA_CARTE.md`
- `docs/frontend/03-AUTH-SECURITE.md`
- `docs/frontend/07-PLAN-CORRECTIFS-FRONTEND.md`
- `loop/experiments.md`
- `backend/docs/decisions/adr-006-minio.md`
- `skill.md`
- `docs/RECOMMENDATION_MATH.md`, `RECOMMENDATION_EVALUATION.md`, `RECOMMENDATION_EVENTS_FEATURE_STORE.md`, `RECOMMENDATION_SAFETY_FAIRNESS.md`
- `docs/RELATIONSHIP_MEMORY_DATA_MODEL.md`
- `docs/AUDIT_360_PRE_PRODUCTION_2026-11-27.md`
- `docs/MY_CULTURE_MATCH_AUDIT_ROADMAP.md`
- `docs/PLAN_ISSUES_2026-11-27.md`

- Ajouter une ligne à ce fichier pour tout nouveau document.
- Lancer `npm run docs:check` avant tout commit touchant à la documentation.
- Mettre à jour le statut (impl/partial/spec/audit/obsolete-risk) lorsqu'un chantier change d'état.
- Ne jamais supprimer un document sans passer par Git (réversibilité).
