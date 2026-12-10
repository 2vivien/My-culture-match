# ADR-008 — Recommandation de posts dans le feed (V1.5 livrable)

## Statut
Accepté. Implémenté derrière `FEATURE_FEED_V2` (`false` par défaut) ; rollback immédiat vers `getFeed` historique.

## Contexte
`docs/FEED_RANKING_ALGORITHM.md` décrit un pipeline first/heavy ranker, un topic graph, des bandits et un reward composite. `backend/docs/algorithms/feed.md` décrit le V1 réel (fanout ZSET + `scoreFeed` 8 termes). Aucun `product_events` n'est instrumenté : le reward et les bandits ne sont pas mesurables. Le code fait foi (ADR-004 : fonctions pures).

## Décision — autorité de livraison
Le code + cette ADR font autorité pour la recommandation de posts en V1.5. Le score R à 13 termes, les bandits, le topic graph appris et les embeddings sémantiques restent une **cible V2 explicite** : à activer seulement après instrumentation `product_events` et démonstration d'un gain offline chiffré.

### Retrieval (≈300 candidats, bornés)
Sources fusionnées puis dédupliquées par `postId` **et** `originalPostId` :
1. `following` : ZSET `feed:following:{user}` (push existant) ;
2. `following` : pull des auteurs au-delà de `CELEBRITY_FOLLOWER_THRESHOLD` (déjà livré) ;
3. `tribes` : posts `published` des tribus rejointes et des tribus publiques recommandées (signal ADR-007) ;
4. `topics` : posts récents dont les tags recoupent `values`/`languages` du viewer (Jaccard pondéré ADR-007) ;
5. `trending` : posts populaires des dernières 24 h (`score`/compteurs), plafonnés.

Chaque source a un plafond indépendant ; le total est borné à 300. Fenêtre par défaut 7 jours, 24 h pour `trending`.

### Score et rerank
- `scoreFeed` existant (8 termes, [0,1]) inchangé ;
- signal communauté ADR-007 : `C_post = .55·C_tribe + .25·Q_tribe + .20·sat(amis,.7)`, absent = 0,5 ;
- `scoreFeed' = clamp(scoreFeed + .10·(2·C_post−1))`, flag `FEATURE_COMMUNITY_SIGNAL` ;
- rerank MMR + quotas topic/culture/owner/joined ADR-007 et quota de format `ceil(.4·k)` (`k∈[10,50]`), relaxation en dernier ;
- pagination par index de rang stable, sans doublon ni saut (commit `981ed72`).

### Exclusions dures (avant score)
`status != published`, `deletedAt`, blocage bidirectionnel, auteur soi-même, tribus non lisibles (`readablePostCondition`), reports/sanctions, posts déjà vus (`feed:seen:{user}`), hide/mute du viewer. Aucune donnée sensible (ethnie, résidence IP) dans les features.

### Explicabilité
Raisons issues uniquement des features utilisées : « parce que tu suis… », « populaire dans ta communauté », « nouveau dans un sujet que tu apprécies ». Aucune raison fabriquée ; pas de raison pour un post sans tribu ni signal.

### Budgets
≤8 SQL groupées (posts, auteurs, tribus, flairs, relations viewer, consentement, tribus lisibles, candidats) + 1 `MGET` compteurs pour 300 candidats. Aucun cache `feed:foryou` n'existe dans le code : le retrieval V1.5 borné est derrière `FEATURE_FEED_V2` (défaut `off` = chemin legacy). Aucune boucle de requêtes par post.

### Évaluation (signaux, pas encore instrumentés)
Offline : NDCG@k, couverture, diversité, nouveauté, taux de hide/report, stabilité de pagination. Online (après `product_events`) : interaction utile, retour, rétention, latence p95.

## Rollback
`FEATURE_FEED_V2=false` → retrieval V1 (100 candidats récents) et `getFeed` inchangé. `FEATURE_COMMUNITY_SIGNAL=false` → score legacy exact, quota désactivé.
