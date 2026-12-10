# Explore, Culture & Community Recommendation

> **Statut : spec.** Ce document décrit une cible de conception, pas l'exécution courante. Les parties implémentées le sont derrière des flags **désactivés par défaut** : la recommandation de communauté V2 (ADR-007, `backend/docs/decisions/adr-007-community-recommendation.md`) ne route que si `FEATURE_EXPLORE_V2` passe à `true` (dispatch dans `backend/src/app.ts`, défaut `false` dans `backend/src/config/env.ts`), et le signal communauté associé exige `FEATURE_COMMUNITY_SIGNAL` (défaut `false`). À défaut, Explore exécute le module historique. Ne pas lire ce document comme la preuve que ces chemins sont actifs en production.

## Objectif

Explore doit être le moteur de découverte de My Culture Match : personnes, cultures, langues, communautés, événements, contenus et sujets.

## Le problème

Un recommender qui ne montre que ce que l'utilisateur connaît déjà crée une bulle. Un recommender totalement aléatoire détruit la pertinence.

Le moteur cherche donc :

```text
relevance + diversity + novelty + serendipity
```

## Candidate sources

```text
personal interests
social graph
culture graph
language graph
community graph
location
trending
editorial/curated
semantic retrieval
exploration
```

## Culture graph

```text
User
 ├── speaks → Language
 ├── interested_in → Topic
 ├── from → Culture
 ├── explores → Culture
 └── member_of → Community

Content
 ├── about → Culture
 ├── about → Topic
 └── in → Language
```

Ce graphe permet de recommander des chemins de découverte.

## Example

```text
Utilisateur
→ cuisine béninoise
→ cuisine ouest-africaine
→ musique béninoise
→ Fon
→ histoire du Bénin
→ culture togolaise
→ diaspora béninoise
```

La propagation doit être contrôlée par distance sémantique et comportement utilisateur.

## Community recommendation

Score :

```text
C =
  interest_fit
+ culture_fit
+ language_fit
+ mutual_follow_overlap
+ activity_fit
+ distance_fit
+ community_quality
+ novelty
- already_seen
- negative_feedback
```

## Community quality

Inclure :

- activité saine ;
- ratio signalement ;
- rétention ;
- diversité ;
- qualité des discussions ;
- modération ;
- ancienneté raisonnable ;
- taux de membres actifs.

Ne pas favoriser une communauté uniquement parce qu'elle produit énormément de posts.

## People in Explore

People discovery doit réutiliser le **Follow ranker** / Love selon la surface. Le Follow ranker est le moteur de suggestions de follow (`GET /api/follows/suggestions`, score `F` : voir [`docs/FOLLOWS_ALGORITHM.md`](FOLLOWS_ALGORITHM.md)).

```text
Explore people
    ↓
intent classification
    ├── follow/social → Follow ranker (FOLLOWS_ALGORITHM.md)
    ├── love → Love ranker
    └── culture/social → Follow ranker
```

Ainsi une personne n'est pas implicitement traitée comme prospect romantique.

## Events

Recommandation selon :

```text
location
culture
language
interests
communities
people I follow attending
historical attendance
calendar/context
```

Une petite composante de nouveauté permet de découvrir des événements nouveaux.

## Serendipity contrôlée

Définition :

```text
serendipity = relevance × unexpectedness × usefulness
```

Un contenu peut être nouveau sans être hors sujet.

## Diversity

Limiter la concentration :

```text
same topic
same culture
same creator
same community
same format
```

Le but est de construire une expérience riche.

## Search vs Recommendation

Search répond :

> « Je sais ce que je cherche. »

Recommendation répond :

> « Montre-moi ce que je pourrais aimer. »

Ne pas mélanger leurs métriques.

## Références

- Instagram Explore architecture: https://engineering.fb.com/2023/08/09/ml-applications/scaling-instagram-explore-recommendations-system/
- PinnerSage, multi-modal user embeddings at Pinterest: https://arxiv.org/abs/2007.03634
- Diversity survey: https://doi.org/10.1016/j.knosys.2017.02.009
- Beyond-accuracy GNN review: https://doi.org/10.3389/fdata.2023.1251072
