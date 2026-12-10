# ADR-007 — Recommandation de communauté (Explore + Feed)

## Statut
Accepté. Implémenté derrière `FEATURE_EXPLORE_V2` et `FEATURE_COMMUNITY_SIGNAL` (tous deux `false` par défaut).

## Contexte
`docs/INDEX.md` §4 constatait plusieurs corpus concurrents sans autorité unique : score C à 9 termes sans poids (`EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md`), score S générique (`RECOMMENDATION_MASTER.md`), score R à 13 termes (`FEED_RANKING_ALGORITHM.md`), formule d'amitié avec `community_overlap` (`RECOMMANDATIONS_AMIS_PARAMETRES.md`). Le code (ADR-004 : fonctions pures) et les audits techniques font foi.

## Décision
L'autorité de livraison est **le code + cette ADR**. Les specs ML (first/heavy ranker, bandits, GNN) restent des cibles V2 non livrées : `product_events` n'est pas instrumenté et les embeddings sont du hashing sans sémantique.

- Explorer : `C = .20I + .12K + .10L + .14F + .10A + .04D + .22Q + .08N − .35·clamp(seen/2) − .50·neg`, somme des poids = 1, borné [0,1], `R>10 ⇒ C=0`.
- Qualité `Q` : 8 signaux ratio-based (.18/.15/.15/.12/.12/.12/.08/.08), shrinkage `bayes(q_raw, min(actifs,30))` ; aucun volume brut ; `actifs` = membres distincts avec ≥1 post `published` sur 30 j, hors bans/sanctions.
- `t.cultures` dérivé du texte via `CULTURE_VOCAB`, puis de `community_quality_daily.culture_codes`, puis `[]` ; K = 6/11 ou 5/11, 0,5 si absent. Ethnie et région exclues de toute similarité.
- Rerank : `MMR = .75·C' − .25·maxSim` ; quotas ≤3/topic, ≤2/culture, ≤1/owner, ≤2/joined ; ≥2 slots exploration et ≥1 hors bulle ; relaxation owner→culture→topic ; jamais Q/sécurité ; ≥30 % de diversité.
- Feed : `C_post = .55·C_tribe + .25·Q_tribe + .20·sat(amis,.7)`, absent = 0,5 ; `scoreFeed' = clamp(scoreFeed + .10·(2·C_post−1))` ; flag off = score legacy exact. Quota de format `ceil(.4·k)` avec `k = FEED_PAGE_LIMIT = 30` → 12, relâché en dernier.
- Explicabilité : 10 templates de tribu + 4 d'événement, tous mappés à une feature utilisée ; fallback « Découverte » ; aucune raison issue de `memberCount`, `visitors`, `reports`, ethnie ou région.
- Contrats préservés : `{tribes,moreTribes,following,images,videos}` (+ `events` additif, + `reason` si `?explain=1`) et `{posts,total,nextCursor}`.

## Alternative écartée
Score R 13 termes / bandits / Two-Tower : coût supérieur, gain non mesurable sans instrumentation, incompatible avec l'ADR-004 et le budget SQL actuel.

## Conséquences
- Nouvelles tables `community_quality_daily` et `tribe_feedback` via migration `0046_community_recommendation.sql` (écrite à la main ; snapshots Drizzle arrêtés à 0010). Le numéro `0020` proposé initialement était déjà occupé : premier numéro libre = 0045.
- Worker `community.quality` planifié à 03h00 UTC, enregistré dans `src/index.ts` (start, close, métriques).
- Config centralisée typée et injectée : `community.config.ts`. Paramètres dans `.env.ci`, pas dans les workflows.
- Flags désactivés : chaque commit laisse le comportement existant intact.

## Vérification
`npm run typecheck` et `npx vitest run tests/unit/community` verts à chaque commit ; simulation Python à graine 42 documentée dans la conception (bornes, sensibilité, comparaison baseline).
