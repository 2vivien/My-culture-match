# Algorithmes — Culture Engine (V1)

> Implémentation : `src/modules/culture-engine/scoring.ts` (+ `embedding.ts`, `profile-vector.ts`, `health.ts`).
> Référence produit : [ALGO-culture-engine.md](../../../ALGO-culture-engine.md) (§5 Feed, §6 Love, §7 Follows). Suggestions de follow : [docs/FOLLOWS_ALGORITHM.md](../../../docs/FOLLOWS_ALGORITHM.md).

## Principes (fonctions pures)

Chaque fonction est **pure et déterministe** : pas d'accès DB/Redis, uniquement ses entrées.
Faciles à tester unitairement (`tests/unit/culture-engine/`).

| Sigle | Fonction | Rôle |
|---|---|---|
| P-ENG | `engagementPred` | Probabilité d'engagement normalisée (likes, comments×2, views) |
| P-SOC | `socialAffinity` | Affinité sociale (tribus communes, follow) |
| P-INT | `interestMatch` | Overlap tags du post / intérêts du profil |
| P-CUL | `cultureResonance` | Cosinus des vecteurs culturels (Hofstede/Schwartz) |
| P-FR | `freshness` | Décroissance temporelle `1/(1+α·age)` |
| P-DIV | `diversityBoost` | Bonus anti-bulle (contenus hors profil habituel) |
| P-QUAL | `qualityEthics` | Qualité/authenticité (longueur du texte) |
| P-ADD | `addictionPenalty` | Pénalité clickbait/outrage (éthique L07) |
| P-SAFE | `safetyFilter` | Score 0 si `status=flagged` (tolérance zéro L03-L04) |

## Score Feed (§5.1)

```
scoreFeed = 0.25·P-ENG + 0.20·P-SOC + 0.15·P-INT + 0.15·P-CUL
          + 0.10·P-FR + 0.05·P-DIV + 0.05·P-QUAL − 0.05·P-ADD
```
`P-SAFE` non-passant → score **0** (jamais proposé).

## Vecteurs (tels quels)

Ces vecteurs sont des **constructions V1 déterministes sans sémantique apprise** — pas des plongements sémantiques de modèle ML.

- **user_profile_vector** (`profile-vector.ts`) : 15 dimensions nommées constantes — Hofstede (6), Schwartz (4) et BigFive (5) valent toutes **0,5** par défaut — fusionnées avec un sac de mots haché (valeurs, langues, racines, ethnie, pays, région) sur 768 positions (`hashEmbedding`). La partie hachée est normalisée L2 à l'intérieur de `hashEmbedding` ; le vecteur fusionné n'est pas renormalisé ensuite.
- **post_vector** (`embedding.queue.ts`) : sac de mots haché du titre + corps + tags du post, sur 768 positions, via le même `hashEmbedding`. Aucune dimension « émotions/vertus/champs lexicaux » n'est calculée.
- **hash signé** (`embedding.ts`) : chaque token est envoyé par SHA-256 vers un indice de dimension et un signe (+/−) stables, compté, puis normalisé L2. Déterministe, mais sans rapport de sens entre tokens : deux textes proches en sens sans tokens communs ne sont pas rapprochés.

Calculés de façon asynchrone (`post.embedding` queue, `culture-engine.batch` nightly).

## Santé (`health.ts` — mesures réelles)

`src/modules/culture-engine/health.ts` calcule **7 métriques** stockées dans `health_metrics`. Les clés décrivent la mesure effective, pas un principe éthique : les sigles L01–L12 du document produit ne sont pas des mesures.

| Métrique stockée | Valeur calculée |
|---|---|
| `flaggedAllPostsRatio` | posts `flagged` de la semaine / total des posts (toutes dates), 0 si aucun post |
| `reportsWeeklyRatio` | signalements de la semaine / posts de la semaine (`max(postsW, 1)`) |
| `flaggedWeeklyCount` | nombre brut de posts `flagged` de la semaine |
| `completedProfilesCount` | nombre d'utilisateurs dont le profil est complété |
| `mutualMatchesCount` | nombre de matchs Love mutuels |
| `openReportsCount` | nombre de signalements encore `open` |
| `flaggedWeeklyRatio` | posts `flagged` de la semaine / posts de la semaine (`max(postsW, 1)`) |

**Absentes du payload** (non calculées, et non pas à zéro) : `L02` (authenticité), `L04` (sûreté), `L07` (anti-addiction — l'ancien `L07_addiction_index` valait `0` en constant et a été retiré), `L10` (bienveillance), `L12` (réversibilité). Les anciennes clés `L01_diversity`, `L03_toxicity_rate`, `L05_emotion_balance`, `L06_growth`, `L08_reciprocity`, `L09_curiosity` et `L11_flagged_rate` ne sont plus écrites ; des lignes historiques de `health_metrics` peuvent encore les contenir. Aucun consommateur applicatif de ces clés (routes, métriques Prometheus) n'existe dans le dépôt.

**Seuils et alertes** : calcul nightly (queue `culture-engine.batch`, cron `0 2 * * *`, planifiée dans `src/index.ts`, worker dans `batch.queue.ts`). `health-alerts.ts` porte les seuils locaux et bornés, uniquement sur les signaux de risque réellement mesurés : `flaggedAllPostsRatio > 0,1`, `flaggedWeeklyRatio > 0,15`, `reportsWeeklyRatio > 0,05`, `openReportsCount > 50`. Chaque dépassement est journalisé en `warn` structuré (`metric`, `value`, `threshold`, `day`) par le worker, sans nouvel endpoint ni cron. `completedProfilesCount` et `mutualMatchesCount` n'ont pas de seuil haut : une valeur élevée n'est pas un risque.

## Apprentissage V1 (simplifié)

Pas de ML en V1 : pondération fixe + `chemistry` constant (0.5) en love.
Le feedback (swipes, conversations > 10 messages) ajustera les poids dans une V2.
