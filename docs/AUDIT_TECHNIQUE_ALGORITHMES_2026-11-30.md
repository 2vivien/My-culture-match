# Audit technique — défis et complexité algorithmique — 30 novembre 2026

> **Bandeau de péremption (à lire avant tout constat ci-dessous).** Cet audit est daté et décrit `main` à `19a2e86`. Plusieurs constats majeurs sont **corrigés sur le code actuel** et ne doivent plus être lus comme l'état courant : compteurs flushés de façon atomique par script Lua (déduction exacte des montants écrits, suppression seulement à zéro — `backend/src/modules/feed/counters.ts`) ; fanout hybride pour les comptes au-delà du seuil de célébrité (push sauté, lecture à la demande fusionnée — `backend/src/modules/feed/fanout.ts`, `feed.service.ts`) ; rognage du ZSET pipeliné dans le même pipeline que le `ZADD` (`fanout.ts`) ; drain des messages temporels borné par lots avec réclamation par `processing_at` (`backend/src/modules/temporal-messages/temporal.drain.ts`). Par ailleurs, les formules Love citées dans cet audit décrivent l'ancien moteur **legacy historique** (`compatLove`), pas le V2 actuel : l'autorité des formules Love est `docs/love-algorithm/02-mathematical-scoring.md` (V2 derrière `LOVE_RANKER_V2`, défaut `off`). Pour tout le reste, relire le code avant de conclure.

> Périmètre : `backend/` et `myculturematch-web/` sur `main` (`19a2e86`).
> Méthode : lecture du code des chemins chauds, comptage des requêtes SQL et Redis par appel, analyse de complexité (temps, mémoire, allers-retours réseau), recherche de défauts de concurrence. Aucune mesure de charge réelle : les chiffres de requêtes sont comptés dans le code, pas mesurés.
> Notation : U = utilisateurs, P = posts, F = abonnés / compagnons, k = taille d'échantillon, d = dimension d'un vecteur.

## 1. Synthèse

### Les 10 risques principaux

| # | Gravité | Sujet | Constat | Effet |
|---|---|---|---|---|
| 1 | 🔴 Bug | **Compteurs perdus** | `flushCounters` lit les deltas Redis (`MGET`), écrit Postgres, puis supprime les clés (`DEL`) : un like arrivé entre la lecture et la suppression est **perdu définitivement** | Likes, vues, partages sous-comptés sous charge |
| 2 | 🔴 Bug | **Posts des comptes populaires jamais livrés** | Au-delà de 10 000 abonnés, `fanoutPostToFollowers` saute l'envoi, mais `getFeed` ne va jamais les chercher (pas de « pull ») | Les abonnés d'un compte populaire ne voient jamais ses posts dans « Abonnements » |
| 3 | 🔴 Vie privée + charge | **Présence diffusée à tous** | `io.emit('presence:online' / 'offline')` envoie chaque connexion/déconnexion à **tous** les sockets connectés | O(N) messages par connexion, O(N²) au total ; tout le monde sait qui est en ligne, y compris les personnes bloquées et en mode fantôme |
| 4 | 🔴 Charge | **Feed : ~300 requêtes SQL par chargement** | `getPostsByIds` hydrate chaque post avec 3 requêtes SQL + 1 Redis (`hydratePost`, en parallèle) sur 100 candidats, pour un pool de 20 connexions | Saturation du pool dès quelques dizaines d'utilisateurs simultanés |
| 5 | 🔴 Charge | **Love : jusqu'à 400 requêtes séquentielles** | `canLikeForLove` (2 requêtes) appelé un par un sur 200 candidats ; échantillon `LIMIT 200` sans `ORDER BY` | Latence de plusieurs secondes et résultats arbitraires au-delà de 200 inscrits |
| 6 | 🟠 Charge | **Recherche par balayage complet** | `ILIKE '%q%'` sur `users`, `posts`, `tribes` sans index trigramme ; Meilisearch indexé mais jamais interrogé | O(P) par recherche |
| 7 | 🟠 Charge | **Index de position absent des migrations** | `users(latitude, longitude)` n'est créé que par `drizzle/people-nearby-hardening.sql`, hors journal | Chaque appel de proximité balaie toute la table `users` |
| 8 | 🟠 Fonctionnel | **Feed limité à 100 posts** | Pagination par `offset` dans 100 candidats recalculés à chaque page ; fenêtre « Pour toi » de 7 jours | Le défilement s'arrête après 5 pages ; chaque page refait tout le calcul |
| 9 | 🟠 Architecture | **Un seul process pour tout** | API, socket.io, 10 workers BullMQ et 4 crons démarrent dans `src/index.ts` | Un pic de traitement (images, batch nocturne) ralentit l'API ; impossible de dimensionner séparément |
| 10 | 🟡 Charge | **Batch nocturne séquentiel** | `recomputeAllProfileVectors` : 2 requêtes par utilisateur, une à la fois, pour tous | ~200 000 allers-retours pour 100 000 utilisateurs, plusieurs heures |

### Ce qui est bien conçu

- **Proximité** (`getPeopleNearby`) : ~7 requêtes regroupées quel que soit le nombre de candidats (visibilité, compagnons, blocages, consentements chargés en lot), puis filtrage en mémoire.
- **Flou de position** : grille + décalage HMAC déterministe, O(1) par point, sans état.
- **Score d'affinité** (`match-score.ts`) : Jaccard pondéré, O(|A| + |B|), dimensions absentes neutralisées, ethnie et région exclues.
- **Messages temporels** : réservation par `processing_at` avec reprise après 10 minutes, qui évite le double envoi entre workers.
- **Écritures idempotentes** : likes, partages et signets en `INSERT … ON CONFLICT DO NOTHING`.
- **Suggestions d'abonnements** : requêtes bornées (200, 500, 30) et chargements en parallèle.

## 2. Coût des chemins chauds

Comptage dans le code, par appel HTTP. « Séquentiel » = requêtes attendues l'une après l'autre.

| Route | Requêtes SQL | Redis | Complexité | Limite d'échelle |
|---|---|---|---|---|
| `GET /api/feed` | ~5 + **3 × 100** (parallèles) | 1 + 100 | O(k·t) score + O(k log k) tri, k = 100 | Pool de 20 connexions saturé |
| `POST /api/posts` (+ fanout) | ~3 + jobs | F `ZADD` (pipeline) + **F `ZREMRANGEBYRANK` séquentiels** | O(F) | 10 000 allers-retours Redis pour un compte à 9 999 abonnés |
| `GET /api/love/matches` | 5 + **2 × 200 séquentielles** | 4 | O(k) score, k = 200 | Latence linéaire, échantillon arbitraire |
| `POST /api/love/search` | 5 + **2 × 200 séquentielles** + appel LLM | 3 | idem + LLM (≤ 8 s) | Idem, plus coût du LLM |
| `GET /api/location/nearby` | ~7 | 0 | Balayage rectangle (`LIMIT 1000`) + O(n) haversine | **Sans index : O(U)** |
| `POST /api/location/heartbeat` | ~5 + relations | émissions socket | rectangle `LIMIT 300` + O(n) | Jamais appelé par le front aujourd'hui |
| `GET /api/connections/suggestions` | ~6 | 3 | O(200 × d) cosinus + tri | Échantillon `LIMIT 200` arbitraire |
| `GET /api/follows/suggestions` | 6 (parallèles) | 0 | O(500) comptage des amis communs | Correct |
| `GET /api/tribes/:id/posts?sort=hot` | 2–3 | 0 | **O(P_tribu log P_tribu)** : expression dans `ORDER BY`, aucun index utilisable | Quelques milliers de posts par tribu |
| `GET /api/search` | 3 | 1 | **O(P + U + T)** balayage `ILIKE` | Linéaire en volume total |
| `GET /api/users/:id/karma` | 3 (2 agrégats `SUM` avec jointure) | 0 | O(votes reçus) à chaque affichage de profil | Pas de cache |
| `POST /conversations/:id/relationship-memory/rebuild` | O(1) + écriture | 0 | **O(M × T)** sur toute la conversation | Coûteux sur les longues conversations |

## 3. Algorithmes en détail

### 3.1 Feed « Pour toi » (`feed/feed.service.ts`, `culture-engine/scoring.ts`)

**Formule** : `score = 0,25·engagement + 0,20·social + 0,15·intérêts + 0,15·culture + 0,10·fraîcheur + 0,05·diversité + 0,05·qualité − 0,05·addiction`, borné à [0, 1] ; 0 si le filtre de sécurité échoue.

| Étape | Complexité |
|---|---|
| Sélection : 100 posts publiés les plus récents sur 7 jours | O(log P) avec `posts_created_idx` |
| Hydratation | **4 allers-retours par post** (auteur, tribu, flair, deltas Redis) |
| Vecteurs culturels (utilisateur + posts) | 2 requêtes, cosinus O(d) par post |
| Score + tri | O(k·t) + O(k log k) |

Défauts :
- **N+1 parallèle** dans `hydratePost` : à remplacer par 3 requêtes `IN (…)` (auteurs, tribus, flairs) et un seul `MGET`.
- `socialAffinity` reçoit toujours `sharedTribes = 0`, et `followingAuthor` vaut simplement « filtre = following » : la composante sociale (20 % du score) est constante.
- `seenPostIds` toujours vide : aucun dédoublonnage des posts déjà vus.
- Pagination par `offset` sur 100 candidats recalculés à chaque page : coût répété, et le fil s'arrête après 100 posts.
- Le fil ne regarde que les 100 posts les plus récents : un bon post de la veille est écarté dès que 100 posts plus récents existent.
- `diversityBoost` utilise l'**ethnie** de l'utilisateur pour mesurer la « nouveauté » des tags. Ce n'est pas exposé, mais c'est incohérent avec la règle d'exclure l'ethnie des calculs de recommandation.

**Cible** : candidats = union (abonnements, tribus suivies, populaires des dernières 24 h, récents) ≈ 300, hydratés en lot ; score stocké par session dans un ZSET Redis ; pagination par curseur ; dédoublonnage des posts vus.

### 3.2 Fanout et fil « Abonnements » (`feed/fanout.ts`)

Modèle **push** : à la publication, `ZADD` dans le fil de chaque abonné (pipeline), puis rognage à 1 000 éléments.

| Point | Constat |
|---|---|
| Coût | O(F) écritures, mais le rognage `ZREMRANGEBYRANK` est fait **un par un avec `await`** : F allers-retours séquentiels |
| Mémoire | Fil Redis : 1 000 entrées × U utilisateurs actifs ; liste d'abonnés chargée entière (`SMEMBERS`, jusqu'à 10 000 ids) |
| **Bug** | Seuil « célébrité » de 10 000 : pas d'envoi **et pas de lecture** côté fil. Il faut le modèle hybride : à la lecture, fusionner les posts récents des comptes populaires suivis (« pull ») |
| Cohérence | Suivre quelqu'un ne rapatrie pas ses posts passés ; ne plus suivre ne les retire pas |

### 3.3 Compteurs (`feed/counters.ts`, flush BullMQ)

Écriture : `INCR post:{id}:d:{compteur}` + `ZADD counters:dirty`. Flush périodique : pour chaque post sale, `MGET` des 5 deltas, `UPDATE posts SET likes = likes + δ`, puis `DEL` des clés.

- **Condition de course (perte de données)** : un `INCR` entre le `MGET` et le `DEL` est effacé sans avoir été écrit en base. Correction : lire et remettre à zéro atomiquement (`GETDEL`, ou `DECRBY` du montant flushé, ou script Lua), puis écrire en base.
- Flush séquentiel : 3 allers-retours par post sale ; à regrouper (`MGET` multiple, `UPDATE … FROM (VALUES …)`).
- Le `ZREM` du set des posts sales est fait après le `DEL` : un like arrivé entre les deux recrée un delta, puis le post est retiré du set ; ce delta reste bloqué en Redis jusqu'au prochain like sur ce post (et le compteur affiché en base est faux d'ici là).

### 3.4 Love (`love/love.service.ts`, `love.ai.ts`)

**Score** : `values = 0,45·compatLove + 0,55·min(100, 20·valeurs communes)` ; `score = 0,4·values + 0,15·objectifs + 0,1·langue + 0,15·culture + 0,2·intérêts`, borné entre 50 et 97 ; 4 meilleurs gardés.

| Étape | Complexité |
|---|---|
| Échantillon | `LIMIT 200` **sans `ORDER BY`** : sous-ensemble arbitraire (ordre physique de la table) |
| Filtres âge/genre | en mémoire, après lecture |
| Contrôle d'accès | **`await canLikeForLove` séquentiel** : 2 requêtes × 200 = 400 allers-retours |
| Score + tri | O(k) + O(k log k) |
| IA | 1 appel LLM optionnel (délai 8 s), sinon analyse par mots-clés |

Le borne basse de 50 % rend tous les profils « compatibles » à au moins 50 % : la note affichée a une faible valeur informative.

**Cible** : `WHERE` sur âge, genre, consentement, bannissement, pays (index composite) ; contrôle d'accès en lot (2–3 requêtes) ; échantillon ordonné (activité, complétude, proximité) ; à terme recherche k plus proches voisins (pgvector, HNSW) en O(log U).

### 3.5 Proximité, flou et temps réel (`location/*`)

| Élément | Algorithme | Complexité |
|---|---|---|
| Sélection | Rectangle englobant de 50 km (`boundingBox`), `LIMIT 1000` | O(log U + n) **avec index**, O(U) sans |
| Distance | Haversine | O(1) par candidat |
| Visibilité | `evaluateNearbyCandidate` (nobody, friends, friends_of_friends, nearby, everyone ; audience choisie ; blocages) | O(1) par candidat après chargement en lot |
| Amis d'amis | `friendsOfFriendsIds` : compagnons de tous les compagnons | **O(F × degré moyen)**, sans borne |
| Flou | grille + décalage HMAC par utilisateur | O(1) |
| Diffusion | `emitNearbyUpdateToVisibleNeighbors` : rectangle `LIMIT 300` | O(n) émissions par battement |

Défis :
- Le rectangle englobant devient faux près des pôles et de l'antiméridien (longitude ±180°), et sa correction en `cos(latitude)` est bornée à 0,2.
- **Trilatération** : bloquée côté serveur (origine imposée, distance calculée sur la position floutée). Toute nouvelle route qui renvoie une distance doit respecter la même règle.
- Aucun appel au battement de position depuis le front : les notifications de proximité et la carte en direct ne fonctionnent pas en pratique (voir #143).
- Cible : PostGIS (`geography`, index GiST, `ST_DWithin`) ou geohash indexé.

### 3.6 Suggestions

| Fonction | Algorithme | Complexité | Défaut |
|---|---|---|---|
| Connexions (`connections.service.ts`) | 200 profils puis score culturel (cosinus) | O(200·d) + tri | Échantillon arbitraire ; quota quotidien dans Redis |
| Abonnements (`users.service.ts`) | Amis d'amis : comptage des abonnements de mes abonnements (≤ 500 lignes) + 30 nouveaux inscrits, score `suggestionScore(mutuels, abonnés)` | O(500 + 30 log 30) | Bon compromis ; les 500 lignes sans tri favorisent les premiers abonnements |
| Cron quotidien `generateDailySuggestions` | Recalcule les suggestions des 100 premiers utilisateurs **et jette le résultat** | 100 × coût des suggestions | Travail inutile : ne stocke rien, et ne couvre que 100 personnes arbitraires |

### 3.7 Tribus (`tribes/tribes.service.ts`)

- **Hot** : `signe(score)·log10(max(|score|, 1)) + âge / 45 000` calculé dans l'`ORDER BY` → tri complet des posts de la tribu à chaque page, O(P log P). À stocker dans une colonne `hot_score` mise à jour au vote et indexée `(tribe_id, pinned DESC, hot_score DESC)`.
- **Controversial** : même problème.
- **Karma** : deux `SUM` avec jointure à chaque affichage de profil, O(votes reçus) ; à maintenir de façon incrémentale (compteur mis à jour au vote) ou à mettre en cache.

### 3.8 Recherche et Explore

- Recherche : `ILIKE '%q%'` → balayage séquentiel de trois tables ; pas de pertinence ni de tolérance aux fautes. Meilisearch est alimenté (posts) mais jamais interrogé. Cible : interroger Meilisearch, indexer aussi utilisateurs et tribus, filtrer ensuite par visibilité ; à défaut `pg_trgm` + index GIN.
- Explore : quatre requêtes « top N » (`memberCount`, `matchScore`, `likes`, `views`) ; les tris sur `likes` et `views` n'ont pas d'index dédié.

### 3.9 Mémoire relationnelle et messages temporels

- Mémoire relationnelle : fréquences et TF-IDF sur les messages de la conversation, O(M × T) ; embeddings par hachage FNV (sans sens) si aucun fournisseur n'est configuré ; cosinus O(d). La reconstruction relit toute la conversation : la rendre incrémentale.
- Messages temporels : cron chaque minute, 50 messages au plus par passage → débit maximal **72 000 par jour** ; un pic au-delà prend du retard. Réservation par `processing_at` correcte.

### 3.10 Modération, limitation de débit, présence

- **Modération** : quelques expressions régulières (insultes françaises, ≥ 3 liens) en O(longueur) ; aucune autre langue ni image analysée.
- **Limitation de débit** (`rate-limit.ts`) : fenêtre fixe `INCR` puis `EXPIRE` **non atomiques** — si le process s'arrête entre les deux, la clé n'expire jamais et l'utilisateur reste bloqué ; la fenêtre fixe autorise jusqu'à 2 × la limite autour du changement de fenêtre. Cible : `SET … EX NX` + `INCR` en transaction, ou fenêtre glissante (ZSET).
- **Présence** : clé `presence:{id}` avec expiration de 120 s ; nettoyage toutes les 5 minutes par `SCAN` de tout l'espace de clés + un `TTL` par clé (O(nombre total de clés Redis), avec un aller-retour par clé de présence). Diffusion globale (point 3 de la synthèse) : envoyer seulement aux compagnons autorisés (`to('user:{id}')`), respecter le mode fantôme et les blocages.

### 3.11 Moteur culturel (`culture-engine/*`)

- Vecteur de profil : dimensions fixes, O(d).
- Embedding : hachage de tokens (« hashing trick »), cosinus O(d) — pas de sémantique.
- Batch nocturne : **tous** les profils complets, un par un, 2 requêtes chacun : O(U) allers-retours séquentiels ; aucune reprise après échec partiel. Cible : traitement par lots (`IN (…)` de 500), uniquement les profils modifiés depuis le dernier passage.

### 3.12 Médias

`sharp` produit une miniature WebP 400 px par image (concurrence 2), dans le même process que l'API ; le fichier entier est chargé en mémoire (`body`). Aucune vidéo n'est transcodée ni limitée en durée.

### 3.13 Frontend

- Regroupement des marqueurs de carte : `supercluster`, O(n log n) à la construction, O(log n + k) par zoom ; diff des marqueurs (`markerDiff`) pour éviter de tout recréer. Correct.
- Recherche de langue : filtre linéaire sur ~7 900 entrées à chaque frappe, avec seuil de caractères : acceptable.
- Bundle unique de 3,85 Mo et JSON de 711 Ko chargés au démarrage (voir `docs/AUDIT_FRONTEND_2026-11-30.md`).

## 4. Défis techniques transverses

| Défi | Pourquoi c'est difficile ici | Piste |
|---|---|---|
| **Confidentialité dans chaque calcul** | Visibilité de position, audience, consentement, blocages, champs masqués doivent être appliqués *avant* tout score ou distance, sinon le résultat trahit la donnée (trilatération, « 100 % = même ethnie ») | Centraliser les contrôles d'accès en fonctions par lot (déjà fait pour la proximité) et les réutiliser partout (Love, suggestions, recherche) |
| **Cohérence Redis ↔ Postgres** | Compteurs, fils, caches de posts, rôles et blocages vivent dans les deux ; invalidations manuelles dispersées | Opérations atomiques (Lua), invalidation centralisée par événement, tests de concurrence |
| **Process unique** | API, temps réel, workers et crons partagent CPU, mémoire et pool SQL | Deux déploiements à partir de la même image : `api` (HTTP + socket) et `worker` (BullMQ + crons), via une variable `ROLE` |
| **Pool de connexions** | 20 connexions pour des routes qui lancent jusqu'à 300 requêtes | Supprimer les N+1 d'abord, puis PgBouncer et réglage par rôle |
| **Migrations** | Snapshots Drizzle arrêtés à 0010, migrations récentes écrites à la main, index critique hors journal | Régénérer les snapshots, rapatrier `people-nearby-*.sql` dans le journal, test de migration sur base vierge en CI |
| **Temps réel multi-instance** | Adapter Redis en place, mais présence et diffusion globales | Salles par utilisateur, diffusion ciblée, limite d'émissions |
| **Dépendances externes** | LLM Love, traduction, embeddings, géocodage, tuiles, email | Délais, repli déterministe (déjà présent pour Love et traduction), budgets et quotas, métriques d'échec |
| **Données géographiques** | Rectangle englobant, pôles et antiméridien, flou, précision | PostGIS ou geohash, tests aux limites |
| **Fuseaux horaires** | Quotas Love remis à zéro à minuit **UTC**, pas à minuit local | Documenter ou utiliser le fuseau de l'utilisateur |

## 5. Plan de correction priorisé

| Priorité | Action | Effort | Gain |
|---|---|---|---|
| P0 | Flush atomique des compteurs (`GETDEL` / Lua) + test de concurrence | S | Plus de perte de likes |
| P0 | Présence : diffusion ciblée aux compagnons autorisés, respect du mode fantôme et des blocages | S | Vie privée + O(F) au lieu de O(N) |
| P0 | Fil Abonnements hybride : « pull » des comptes populaires suivis à la lecture | M | Posts enfin livrés |
| P0 | Migration journalisée de l'index `users(latitude, longitude)` | S | Proximité O(log U) |
| P1 | Hydratation des posts en lot (3 requêtes au lieu de 300) | M | Feed ×50 moins de requêtes |
| P1 | Love : filtres SQL + contrôle d'accès en lot + échantillon ordonné (#148) | M | 400 → ~5 requêtes |
| P1 | Rognage des fils en pipeline ; suppression du cron de suggestions inutile | S | — |
| P1 | Recherche via Meilisearch (#141) | M | O(log n) |
| P1 | Séparer les rôles `api` / `worker` | M | Isolation des charges |
| P2 | `hot_score` indexé pour les tribus ; karma incrémental | M | Tri O(log P) |
| P2 | Feed : candidats multi-sources, curseur, dédoublonnage, composante sociale réelle | L | Qualité du fil |
| P2 | Batch culturel incrémental et par lots ; pgvector + HNSW | L | Nocturne en minutes |
| P2 | Limitation de débit atomique (ou fenêtre glissante) | S | — |
| P2 | Mémoire relationnelle incrémentale ; débit des messages temporels | M | — |
