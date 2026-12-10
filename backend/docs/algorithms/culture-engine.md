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

## Santé (`health.ts` — étiquettes ≠ mesures)

`src/modules/culture-engine/health.ts` calcule **8 métriques** stockées dans `health_metrics`, mais leurs noms ne décrivent pas ce qu'elles mesurent. Valeurs réelles du code :

| Métrique stockée | Valeur calculée |
|---|---|
| `L01_diversity` | posts `flagged` de la semaine / total des posts — **pas** une diversité |
| `L03_toxicity_rate` | signalements de la semaine / posts publiés de la semaine (`max(postsW, 1)`) |
| `L05_emotion_balance` | nombre brut de posts `flagged` de la semaine |
| `L06_growth` | nombre d'utilisateurs dont le profil est complété |
| `L07_addiction_index` | **0, constant** |
| `L08_reciprocity` | nombre de matchs Love mutuels |
| `L09_curiosity` | nombre de signalements encore ouverts |
| `L11_flagged_rate` | posts `flagged` de la semaine / posts publiés de la semaine |

Aucune métrique `L02`, `L04`, `L10` ou `L12` n'est calculée. Calcul nightly (queue `culture-engine.batch`, cron `0 2 * * *`, `batch.queue.ts`) : les métriques sont stockées, **aucun seuil ni alerte** n'est appliqué dans le worker.

## Apprentissage V1 (simplifié)

Pas de ML en V1 : pondération fixe + `chemistry` constant (0.5) en love.
Le feedback (swipes, conversations > 10 messages) ajustera les poids dans une V2.
