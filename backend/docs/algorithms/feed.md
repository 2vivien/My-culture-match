# Algorithmes — Feed

> **Autorité V1.5 :** [ADR-008](../decisions/adr-008-feed-post-recommendation.md) pour la recommandation de posts (retrieval multi-sources, score, rerank, exclusions, budgets). Ce document décrit le socle fanout push/pull conservé tel quel.

## Modèle : Fanout push (+ pull pour célébrités)

### Publication

```
POST /api/posts
  → INSERT posts (PG)
  → BullMQ job feed.fanout :
       followers = ZRANGE followers:{authorId} (Redis)
       si followers > 10 000 → mode PULL (pas de fanout, les followers lisent directement)
       sinon → pour chaque follower : ZADD feed:following:{followerId} timestamp postId
```

### Lecture "Following"

```
ZREVRANGE feed:following:{userId} cursor cursor+limit
  → fetch des posts en batch (cache Redis post:{id} / PG)
  → enrichissement : auteur, compteurs, likedByMe
  → { posts, nextCursor }
```

Pagination **cursor-based** (timestamp + id), jamais d'OFFSET.

**Hybride célébrités (réel) :** au-delà du seuil `CELEBRITY_FOLLOWER_THRESHOLD` (10 000 abonnés), `fanoutPostToFollowers` saute le push (`fanout.ts`) ; à la lecture, `followingCandidates` fusionne les posts poussés du ZSET et les posts récents tirés à la demande des auteurs populaires suivis (`feed.service.ts`), puis déduplique le tout.

### Lecture "For You" (recommandation)

**Chemin par défaut (legacy, `FEATURE_FEED_V2=false`) :**

1. 100 posts publiés les plus récents des 7 derniers jours lus en PostgreSQL (`FEED_CANDIDATES = 100`, `feed.service.ts`) — aucun retrieval Meilisearch sur ce chemin.
2. Score via Culture Engine (`scoreFeed`), tri décroissant (chronologique pour le filtre `new`).
3. Aucune étape « minimum 30 % de diversité » dans `getFeed`, et aucun cache Redis `feed:foryou:{userId}` dans le code du feed.

Nuance : le seul `0,3` de diversité existant est `diversityFloor` de la config communauté, appliqué au MMR des **tribus** (`recommendation/community/mmr.ts`), pas un quota du feed « For You ».

**V1.5 multi-sources (derrière `FEATURE_FEED_V2`, défaut `false` dans `backend/src/config/env.ts`) :** les candidats viennent de `fetchFeedSourceIds` fusionnés par `mergeCandidates` (`feed.service.ts`, branche `v2 && filter === 'for-you'`), avec hydratation par lot et suivi des posts déjà vus (`feed:seen:{userId}`) propres à ce chemin. Autorité : ADR-008 (lien en tête).

### Lecture "Popular" / "New"

- **Popular** : `P-ENG` + `P-FR` dominants (pas de personnalisation sociale).
- **New** : chronologique inverse (`P-FR`).

## Cache & trim

- `feed:following:{userId}` : ZSET sans TTL, **trim à 1000 posts** (dans le même pipeline que le `ZADD` de fanout, `fanout.ts`).
- `post:{id}` : HASH, TTL 30 min.
- Aucune clé `feed:foryou:{userId}` n'est écrite ou lue par le feed actuel.

## Compteurs

- Likes/comments/views : `INCR post:{id}:{metric}` (Redis).
- Flush **batch toutes les 5 min** vers PG (worker `counters.flush`).
- PG = référence, Redis = temps réel.

## Backfill & règles métier

- Posts bloqués / users bloqués / `status != published` → exclus.
- Feed vide → backfill (posts populaires récents).
- Créateur du post → pas de notification à soi-même.

## Scalabilité

Le modèle push tient jusqu'à ~10 k followers/auteur ; au-delà → pull.
Tout le détail est dans [`../scalability/feed.md`](../scalability/feed.md) et l'ADR [`../decisions/adr-003-feed.md`](../decisions/adr-003-feed.md).
