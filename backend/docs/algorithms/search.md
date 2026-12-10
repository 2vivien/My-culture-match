# Algorithmes — Recherche

## Statut
Recherche ≠ recommandation. Ce document décrit le serving réel : `GET /api/search`, rate-limit 30/min.

## Posts — Meilisearch avec fallback déterministe
1. Si l'index `posts` répond, Meilisearch fournit les **ids candidats** ordonnés par pertinence (`search-meili.ts`) ; la visibilité (`readablePostCondition`, blocages, consentement) est toujours appliquée côté SQL/service.
2. Tri final par rang Meili, départage par id, puis pagination.
3. Si Meilisearch est indisponible ou ne répond pas, retour au `ILIKE '%q%'` existant, trié par date décroissante : aucun résultat n'est inventé.

## Utilisateurs et tribus — différé
Seuls les posts sont indexés aujourd'hui (`search.queue.ts`). Les utilisateurs et tribus restent sur `ILIKE` indexé ; leur indexation Meilisearch est une évolution V2, avec les mêmes filtres de visibilité appliqués après récupération des ids.

## Contrat
`{users, posts, tribes}`, pagination `limit/offset` inchangée. Aucune recommandation, aucun score personnel : la recherche répond à « je sais ce que je cherche ».
