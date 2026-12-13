# 05 — Apprentissage continu, ranking et exploration

## Objectif

Le moteur doit devenir meilleur avec les retours réels sans transformer les utilisateurs en cobayes ni enfermer le système dans ses premières hypothèses.

## Labels utiles

Un simple `like` n'est pas suffisant.

Créer des événements :

```text
impression
profile_open
photo_expand
like
pass
message_start
reply
conversation_10_messages
conversation_24h
conversation_7d
mutual_match
unmatch
report
block
```

Les labels les plus forts sont généralement les événements de qualité, pas uniquement le clic.

## Reward hiérarchique

Exemple de reward initial :

```text
pass                  -0.10
profile_open          +0.05
like                  +0.20
mutual_match          +0.60
reply                 +0.35
conversation_24h      +0.80
conversation_7d       +1.00
report                -1.50
block                 -2.00
```

Ces nombres sont des priors de lancement. Ils doivent être calibrés et surtout ne pas être utilisés pour optimiser artificiellement l'engagement.

## Pairwise Learning-to-Rank

Pour un utilisateur `u`, si `i` est préféré à `j` :

```text
L = -log σ(s(u,i) - s(u,j))
```

C'est l'idée générale derrière le Bayesian Personalized Ranking (BPR).

Le système apprend donc :

```text
aime(i) > pass(j)
```

plutôt que seulement :

```text
i = 1
```

## Hard negatives

Un candidat peut être particulièrement utile comme exemple négatif lorsqu'il était très bien classé mais a été rejeté.

```text
hard_negative = high_rank + explicit_pass
```

Mais il faut éviter de traiter un seul pass comme une préférence permanente : un pass peut être contextuel.

## Contextual bandit

Après avoir un ranker fiable, introduire progressivement l'exploration.

Deux politiques classiques :

- Thompson Sampling ;
- Upper Confidence Bound (UCB).

La littérature récente continue d'étudier les contextual bandits pour équilibrer exploitation et exploration dans les systèmes de recommandation. [1][2]

## UCB simplifié

```text
UCB_i = μ_i + c sqrt(log t / n_i)
```

- `μ_i` = reward moyen estimé ;
- `t` = nombre total d'observations ;
- `n_i` = observations du candidat/segment ;
- `c` = exploration.

## Thompson Sampling

Pour une récompense binaire, on peut commencer avec :

```text
θ_i ~ Beta(α_i, β_i)
```

Puis choisir selon un échantillon `θ_i`.

## Important pour Love

L'exploration ne doit jamais contourner :

- blocage ;
- consentement ;
- âge ;
- règles de sécurité ;
- préférences dures ;
- paramètres de visibilité.

L'exploration ne s'effectue **qu'à l'intérieur de l'espace des candidats admissibles**.

## Cold start

Pour un nouvel utilisateur :

```text
profile + 6 questions
        ↓
content similarity
        ↓
semantic similarity
        ↓
small controlled exploration
```

Pour un utilisateur avec beaucoup d'historique :

```text
profile + behavior + graph + conversation
```

## Drift

Les goûts changent.

Pour un feature comportemental :

```text
feature_t = ρ feature_old + (1-ρ) feature_new
```

avec `ρ` adapté au type de signal.

## Online vs offline

### Offline

Tester :

- Recall@4 ;
- Precision@4 ;
- NDCG@4 ;
- reciprocal match rate ;
- calibration ;
- diversity ;
- coverage.

### Online

Tester :

- mutual match ;
- first reply ;
- conversation quality ;
- report/block rate ;
- satisfaction ;
- long-term retention ;
- proportion de personnes correctement exposées.

## Éviter le feedback loop

Si le moteur ne montre que des profils populaires, ils reçoivent plus de likes et deviennent encore plus populaires.

Solution :

```text
relevance
+ exploration
+ exposure balancing
+ diversity
```

## Ne pas optimiser uniquement le match

Un match peut être rapide mais mauvais.

Le KPI de haut niveau devrait être une combinaison :

```text
Quality =
  match
+ meaningful_conversation
+ reciprocity
+ safety
+ satisfaction
```

## Jeu de données d'entraînement et biais d'exposition (#350)

Le jeu de données s'exporte en lecture seule :

```bash
LOVE_DATASET_SECRET=... npm run dataset:love -- --version 1 --from 2027-01-01 --to 2027-03-31
```

La commande produit un CSV et un `manifest.json` (lignes, colonnes, exclusions par motif, sha256 du CSV). Mêmes données et même version donnent exactement le même fichier. Elle n'appelle ni le provider LLM ni le moteur.

**Une ligne par profil renvoyé dans une sélection exécutée** (`matching_snapshot_items`), avec :

- le rang d'origine ;
- les scores du moteur (`score_display`, `breakdown_*`) ;
- la version d'algorithme ;
- `rendered`, `seen` (carte visible à 50 % pendant 1 s) et `profile_open` ;
- un `label` tiré des seuls événements serveur. Du plus fort au plus faible : `report` > `block` > `matched` > `request_sent` > `accept` > `pass`, sinon `none`.

**Biais d'exposition.** Le moteur décide de ce que la personne voit, et elle ne réagit qu'à ce qu'elle a vu. Trois règles en découlent :

- **La position et la vue sont des colonnes, pas des labels.** Un profil au rang 4 jamais vu n'est pas un refus. `seen = 0` avec `label = none` signifie « pas d'information », pas « négatif ».
- **Un profil renvoyé mais jamais affiché est exclu** (motif `not_rendered`) au lieu d'être compté comme négatif.
- **Pour comparer des rangs, rapporter les actions aux profils vus**, pas aux profils renvoyés (panneau admin Love, colonne « Acceptation / vus »). Pour l'apprentissage, pondérer par l'inverse de la propension d'exposition par rang (IPS) ou entraîner en pairwise entre profils vus d'une même sélection.

**Exclusions, comptées par motif dans le manifeste :**

| Motif | Cas exclu |
|---|---|
| `failed_snapshot` | Sélection en échec. |
| `not_rendered` | Profil jamais affiché : ni impression `ui_rendered`, ni action serveur (`accept`, `pass`, `defer`), qui ne part que d'une carte affichée. |
| `rank_mismatch` | Événement dont le rang diffère de l'item. |
| `action_before_render` | Rendu annoncé par le client plus de 5 min après l'action. L'heure serveur du rendu n'est pas comparée : le lot d'impressions part environ 1,5 s après l'affichage. |
| `duplicate_event` | Doublon d'un même événement ; le premier fait foi. |
| `deleted_user` | Profil d'un compte effacé, déduit de l'écart entre `result_count` et les items restants. Une personne effacée emporte ses sélections, qui ne sont donc pas comptées. |

**Jamais exportés :** texte des messages, transcriptions, audio, signaux d'inférence, critères de recherche (genre, religion…), horodatage fin (seul le jour d'exécution figure).

Les identifiants sont des HMAC-SHA256 dont le sel dérive de `LOVE_DATASET_SECRET` et de la version. Deux versions ne sont donc pas reliables entre elles.

## Références

1. Ban et al., *Neural Exploitation and Exploration of Contextual Bandits*, JMLR, 2026. https://www.jmlr.org/beta/papers/v27/23-0582.html
2. Pires et al., *Exploitation Over Exploration: Unmasking the Bias in Linear Bandit Recommender Offline Evaluation*, RecSys 2025. https://doi.org/10.1145/3705328.3748166
3. Liu et al., *Transferable Contextual Bandit for Cross-Domain Recommendation*, AAAI. https://ojs.aaai.org/index.php/AAAI/article/view/11699
4. RecBole — framework de recherche et benchmark recommandation. https://github.com/RUCAIBox/RecBole
