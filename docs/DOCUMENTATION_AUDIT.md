# Audit — Architecture & Documentation

> **Date :** 27 novembre 2026 — **mis à jour le 28 novembre 2026** (voir §7)  
> **Méthode :** lecture du code source, des manifestes, de la configuration et de l'arborescence ; croisement systématique des affirmations documentaires avec les fichiers réellement présents. Aucune exécution de services, aucun test de pénétration.  
> **Résultat :** la documentation contenait plusieurs couches superposées (prompts de génération, journaux de refactoring obsolètes, templates de stack). La couche canonique est désormais : [README.md](../README.md) → [ARCHITECTURE.md](ARCHITECTURE.md) → [backend/docs/README.md](../backend/docs/README.md) → spécifications métier.

---

## 1. Constat global

La documentation du dépôt (~10 000 lignes Markdown) s'était accumulée en quatre strates :

1. **Spécifications produit et algorithmes** (`docs/`, racine) — volumineuses, utiles, mais jamais indexées les unes par rapport aux autres ;
2. **Documentation technique backend** (`backend/docs/`) — la plus fiable, mais avec quelques affirmations datées ;
3. **Prompts et skills d'agent** (racine, `loop/`) — outils de génération, pas de la documentation de produit ;
4. **Résidus de templates et journaux de travail** (`myculturematch-web/README.md`, `resolve-issues.md`, fichiers `* (1)`) — sans valeur documentaire durable.

Le défaut principal n'était pas le manque d'information mais l'**absence de hiérarchie** : le README racine tenait en une ligne, et 60 documents n'étaient référencés par aucun index.

---

## 2. Faits vérifiés

| # | Constat | Preuve |
|---|---|---|
| F1 | README racine = un seul titre | `README.md:1` avant réécriture |
| F2 | README web = template Google AI Studio (clé `GEMINI_API_KEY`, lien AI Studio) | `myculturematch-web/README.md:1-20` avant réécriture |
| F3 | ~~Le mobile n'a aucun appel réseau~~ | **Obsolète** : `mobile-app/` a été retiré du dépôt |
| F4 | ~~Auth mobile immédiate, sans token~~ | **Obsolète** (mobile retiré) |
| F5 | Le backend n'utilise pas `better-auth` | `backend/package.json:27-49` (auth via `jose`, `otp.service.ts`, `session.service.ts`) |
| F6 | Script `seed` documenté mais absent | `backend/docs/README.md:57` vs `backend/package.json:10-26` |
| F7 | Références cassées vers `LANCEMENT-BOUCLE.md` (5 occurrences) alors que le fichier s'appelle `LANCEMENT-BOUCLE (1).md` | `loop/00-LISEZ-MOI.md`, `loop/program.md`, `loop/verificateur-02-securite.md` |
| F8 | `resolve-issues.md` pointe vers `file:///home/vivien/Workspace/...` et des composants disparus (`StepAvatar.tsx`, `StepsBasicInfo.tsx`) | `resolve-issues.md:11-39` |
| F9 | Les trois gros fichiers `PROMPT_*` / `MASTER PROMPT` sont des instructions de génération (« Pour Kimi », « À exécuter »), non référencées par aucun autre document | en-têtes des fichiers + recherche de mentions |
| F10 | 34 migrations Drizzle, dont mémoire relationnelle, chat V2, messages temporels, communauté, position, lieux et événements | `backend/drizzle/` |
| F11 | Le web n'utilise pas React Router mais un routeur History API (pas de `#`) | `myculturematch-web/src/lib/router.ts:1-100` |
| F12 | ~~Toolchain mobile Expo 54 / presets 55-56~~ | **Obsolète** (mobile retiré) |
| F13 | Les corpus `RECOMMENDATION_*`, `love-algorithm/*`, `RELATIONSHIP_FUTURE_FEATURES` ne sont cités par aucun index et décrivent des cibles, pas des modules livrés | analyse des liens et mentions croisés |
| F14 | ~~CI centrée sur `backend/**`~~ | **Corrigé** : `web-ci.yml` couvre le web ; la CI backend exécute désormais les tests d'intégration |
| F15 | `.claude/worktrees/` contient 9+ copies de tout le dépôt, non suivies par Git | répertoire non suivi ; laissé intact |

Corrections mineures au rapport d'exploration initial : `react-native-reanimated` est en **4.1.1** (et non 4.1.7) ; les fichiers `grafana/dashboards/mcm-backend.json` et `docker-compose.observability.yml` existent bien sous `backend/`.

---

## 3. Décisions de nettoyage

### Supprimés

| Fichier | Raison |
|---|---|
| `PROMPT_MASTER_BACKEND_MCM.md` (740 l.) | Prompt de génération « Pour Kimi », non référencé ; sa cible (`backend/docs/`) existe |
| `MICRO_PROMPTS_BACKEND_MCM.md` (1 037 l.) | Prompts d'exécution par module, non référencés ; redondants avec le code et les ADR |
| `MASTER PROMPT - ARCHITECTE BACKEND - STAFF ENGINEER.md` (1 546 l.) | Prompt de génération, non référencé |
| `resolve-issues.md` (253 l.) | Journal de refactoring avec chemins absolus morts et composants supprimés |

### Renommé

| Avant | Après | Raison |
|---|---|---|
| `loop/LANCEMENT-BOUCLE (1).md` | `loop/LANCEMENT-BOUCLE.md` | 5 documents attendent ce nom exact ; le suffixe `(1)` cassait les liens |

### Réécrits

| Fichier | Avant | Après |
|---|---|---|
| `README.md` | 1 ligne | Index canonique : démarrage, stack, architecture, documentation, limites |
| `myculturematch-web/README.md` | Template AI Studio | Setup réel du workspace web |

### Créés

- `docs/ARCHITECTURE.md` — architecture réelle et tableau des écarts documentaires.
- `docs/DOCUMENTATION_AUDIT.md` — ce rapport.

### Conservés avec statut

| Ensemble | Statut |
|---|---|
| `backend/docs/**` | Documentation technique de référence ; deux correctifs appliqués (auth, script `seed`) |
| `stack.md` | Référence d'infrastructure ; à lire avec les réserves de l'architecture (frontend) |
| `SKILL-audit-fonctionnel-ultra-complet.md` | Contrat fonctionnel utile ; référencé par `stack.md` et l'audit 360 |
| `SKILL_web.md`, `skill-refractory.md`, `loop/**` | Règles de travail d'agent — hors documentation d'architecture ; conservées |
| `SKILL_react_native.md`, `docs/F11_CONTENU_SUR_LA_CARTE.md`, `docs/frontend/03-AUTH-SECURITE.md`, `docs/frontend/07-PLAN-CORRECTIFS-FRONTEND.md`, `loop/experiments.md`, `backend/docs/decisions/adr-006-minio.md` | Supprimés lors de la consolidation du 29/11/2026 (obsolètes ou inutiles) |
| `docs/RELATIONSHIP_*`, `docs/RECOMMENDATION_*`, `docs/love-algorithm/**`, `docs/CHAT_V2.md`, `docs/TEMPORAL_MESSAGES.md` | Spécifications cibles ; conservées et indexées, avec avertissement explicite |
| `docs/AUDIT_360_PRE_PRODUCTION_2026-11-27.md`, `docs/MY_CULTURE_MATCH_AUDIT_ROADMAP.md`, `docs/PLAN_ISSUES_2026-11-27.md` | Supprimés lors de la consolidation du 29/11/2026 (audits datés) |
| `.claude/worktrees/` | Non suivi par Git ; laissé intact (appartient à l'environnement de l'utilisateur) |

---

## 4. Qualité de la documentation restante

### Points forts

- Le backend dispose d'une documentation structurée : architecture, API, base de données, sécurité, algorithmes, scalabilité, ops, observabilité et 6 ADR.
- Les migrations et les modules correspondent globalement aux spécifications de mémoire relationnelle, chat V2 et messages temporels.
- Les prompts supprimés ont été remplacés par des référentiels lisibles et indexés.

### Points faibles persistants

1. **Web** : pas de runner de tests unitaires (la logique pure est testée depuis le backend) ; les écrans récents n'ont pas été essayés manuellement dans un navigateur.
2. **Déploiement** : le test de fumée est réparé mais la production reste en déploiement manuel ; le compose de production référence une image MinIO qui n'existe plus.
3. **Spécifications orphelines** : plusieurs corpus (recommandation, love-algorithm) ne sont rattachés à aucune feuille de route opérationnelle.
4. **Processus `loop/`** : `program.md` contient encore des champs non remplis (`[à remplir]`, `[4]`, `[30]`).
5. **Obsolescence latitude** : références à des chemins locaux d'un autre poste dans d'anciens fichiers ; vérifier périodiquement avec une recherche `file:///`.

---

## 5. Actions restantes, par priorité

| Priorité | Action | État au 28 novembre 2026 |
|---|---|---|
| P0 | Décider du périmètre du mobile | **Fait** : `mobile-app/` retiré |
| P0 | Démontrer par des tests les contrôles d'accès (IDOR/BOLA), consentement, blocage, suppression de compte | **Largement fait** : matrice d'accès tribus privées, position, consentement, export/suppression ; à compléter (voir §7) |
| P0 | Corriger les vulnérabilités de la revue de code du 28 novembre (position, XSS, Love) | **En cours** (voir §7) |
| P0 | Choisir un stockage objet de production (l'image MinIO n'est plus publiée) | **À décider** |
| P1 | Ré-authentification pour la suppression de compte | **À décider** (décision produit) |
| P1 | Seuil de couverture | **Fait** : `statements: 80` dans `backend/vitest.unit.config.ts` ; un run complet de couverture reste à jouer pour confirmer le taux atteint |
| P1 | Ajouter une CI web | **Fait** (`web-ci.yml` : typecheck, build et job E2E Playwright contre backend réel ; exécution runtime à confirmer sur GitHub) |
| P2 | Rattacher les corpus de recommandation et `love-algorithm/` à une feuille de route datée | À faire |
| P2 | Renommer `myculturematch-web/package.json` (`name: react-example`) | À faire |
| P2 | Remplir `loop/program.md` ou archiver `loop/` | À faire |
| P3 | Script de vérification des liens internes | À faire |

---

## 6. Périmètre et limites de cet audit

- L'audit porte sur la documentation et l'architecture **telle que décrite par le code**, pas sur le comportement à l'exécution.
- Aucun service n'a été démarré, aucun test n'a été joué, aucun déploiement n'a été inspecté.
- Les suppressions sont réversibles via Git (`git show HEAD:<chemin>`).
- Ce rapport ne remplace pas l'audit de sécurité produisant des preuves adversaires ; il le rend simplement lisible.

---

## 7. Mise à jour du 28 novembre 2026 — revue de code

Quatre relectures en lecture seule (position, contrôle d'accès, Love et compte, front) ont porté sur environ 6 400 lignes ajoutées. Constats principaux, chacun appuyé par un fichier et un scénario :

- **Critiques** : coordonnées GPS exactes d'inconnus renvoyées par `GET /connections/nearby` ; trilatération possible dans `GET /location/nearby` (origine libre, distance sur position exacte) ; XSS stockée via l'avatar des marqueurs de la carte ; suppression d'une tribu privée, ou du compte de son créateur, rendant publics les posts.
- **Élevés** : événements WebSocket de proximité diffusés à des personnes ayant bloqué l'émetteur ; libellé d'adresse d'une story ; blocage à sens unique et âge non vérifié dans Love ; quota IA contournable ; cache de posts contournant la modération ; banni devenant membre par une demande d'adhésion en attente.
- **Défauts de `main` corrigés au passage** : seconde lecture d'un post répondant 500 (dates du cache JSON) ; table `user_location_settings` absente d'une base montée par `migrate` ; dates brutes dans une requête SQL.

État des corrections (29 novembre 2026) : contrôle d'accès corrigé (PR #110) ; les branches `fix/review-web`, `fix/review-location` et `fix/review-love-account` ont été fusionnées dans `main`. **Trilatération (C2) corrigée** : `GET /api/location/nearby` n'accepte plus d'origine en query et la distance affichée dérive de la position obfusquée, en paliers grossiers (9 tests unitaires dédiés, typecheck vert). Ces points ont été traités par la suite — voir §8.


---

## 8. Mise à jour du 4 décembre 2026 — correction des constats techniques

Rapport précédent à jour sur la structure, mais plusieurs constats de sécurité étaient encore ouverts. État réel à ce jour :

| Constat | État |
|---|---|
| OTP : lecture/modification Redis non atomique | **Corrigé** — scripts Lua atomiques (`otp.service.ts`), comme le compteur de tentatives 2FA et les échecs de connexion en SQL atomique |
| Suppression de compte : OTP sans limite dédiée | **Corrigé** — `POST /api/users/me/delete-otp` applique `checkOtpSendLimit` + une limite propre par compte |
| Consentement / position : JSON non validé | **Corrigé** — `zValidator` strict sur les trois routes concernées (champs, enums, bornes latitude/longitude) |
| Feed : blocages à sens unique | **Corrigé** — helper partagé `blockedCounterparts()` utilisé par feed, recherche et suivi ; test unitaire dédié |
| Store Zustand persistant | **Corrigé** — `partialize` ne garde que les préférences ; `profileDetails`, `currentUser` et l'email ne sont plus écrits sur l'appareil |
| Polling messagerie (5 s) | **Corrigé** — 30 s et suspendu quand l'onglet n'est pas visible |
| `any` dans `loveService.ts` et le chat | **Corrigé** — types explicites pour les résultats Love et les `glow` du chat |
| Dockerfile Node 20 / secrets par défaut | **Corrigé** — Node 22, secrets de production obligatoires, refus des identifiants de dev en production |
| Branche `main` non protégée | **Corrigé** — protection activée sur GitHub (1 revue obligatoire, revues obsolètes rejetées) |

**Contrat de prévisualisation privée (#253)** : `GET /api/tribes/:id` renvoie, pour un non-membre d'une communauté privée, une liste blanche explicite — `id`, `name`, `tag`, `avatar`, `glow`, `visibility`, `joined`, `requestPending`, `createdAt` — et des valeurs neutres pour tous les autres champs (`description: null`, `rules: []`, `moderators: []`, `socialLinks: {}`, compteurs à 0). `GET /rules` et `GET /moderators` suivent la même politique via ce DTO, sans 403 aveugle : le parcours de demande d'adhésion reste intact.

Le routeur History API maison et la géolocalisation restent des points de vigilance : le premier gagne des tests au fil des correctifs, la seconde dispose déjà d'une suite de tests unitaires location (audience, visibilité, obfuscation, consentement).
