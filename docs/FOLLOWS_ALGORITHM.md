# Follows Recommendation Engine — Suggestions de Follow / Following

## Mission

Recommander des personnes à **suivre** (`follow`) avec lesquelles un lien a du sens, pas simplement les utilisateurs les plus proches ou les plus populaires.

La plateforme n'a qu'une seule relation sociale : **`follow` / `following` / `followers`**. Il n'existe pas de système séparé de « connexion », de « compagnon » ni d'« intéressé » entre personnes. Le RSVP `interested` aux événements et le moteur **Love** restent intacts et indépendants.

- Endpoint de lecture : `GET /api/follows/suggestions`
- Feedback explicite : `POST /api/follows/suggestions/:id/dismiss`
- Inventaire détaillé des paramètres (contexte, écarts, historique) : [`docs/RECOMMANDATIONS_AMIS_PARAMETRES.md`](RECOMMANDATIONS_AMIS_PARAMETRES.md)
- Règles Follow/Following côté backend : [`backend/docs/algorithms/follows.md`](../backend/docs/algorithms/follows.md)

## Filtres durs (avant tout score, dans cet ordre)

Un candidat exclu par l'un de ces filtres n'entre jamais dans le scoring, quelle que soit sa pertinence par ailleurs :

1. **soi-même** — le compte courant n'est jamais suggéré ;
2. **paire existante** — un follow `ACCEPTED` ou une demande `PENDING` vers le candidat exclut toute nouvelle suggestion ;
3. **blocage** — blocage dans un sens ou dans l'autre ;
4. **dismiss** — suggestion déjà masquée (`dismissed_suggestions`) ;
5. **ban** — compte banni/suspendu ;
6. **discovery** — `discoveryVisibility` / découvrabilité refusée (`canDiscover`) ;
7. **request** — `requestVisibility` refuse la demande de suivi (`canRequestFollow`) ;
8. **profile** — profil non consultable (`profileVisibility`, via `viewableFieldsFor()` / `canViewProfile()`) ;
9. **âge ≥ 16 ans** — seuil plateforme (Love garde son seuil propre de 18 ans) ;
10. **profil complété** — `profileCompleted = true` requis.

La géographie n'est **jamais** un filtre dur : hors du rayon autorisé, le terme géographique est simplement absent du score (voir § Score).

## Retrieval (sources de candidats, bornées)

| Source | Définition | Borne |
|---|---|---|
| S1 — Friends-of-friends (2ᵉ degré) | Personnes suivies par au moins une personne que je suis déjà, **triées avant plafonnement** | 500 lignes brutes → 200 candidats retenus |
| S2 — Nouveaux profils | Profils complétés récents, triés par `createdAt DESC` | 30 |
| S3 — Tribus partagées | Membres des tribus que je suis / auxquelles j'appartiens | 100 |
| S4 — Pool général borné | Pool de candidats général, pré-tronqué puis réduit | 300 → 100 |
| S5 — Nearby autorisé | Personnes dans le rayon de proximité, uniquement si la localisation est autorisée des deux côtés | 50 km |
| S6 — Événements partagés | Co-participants à un même événement ; le RSVP `interested` est **conservé** comme signal (à côté de `going`) | — |
| S7 — Exploration déterministe | Échantillonnage stable par hash (même graine user/candidat ⇒ même sélection), pour explorer sans aléatoire non reproductible | — |

L'union des sources est dédupliquée, puis les filtres durs s'appliquent, puis le score.

## Score de suggestion — formule exacte

`F(A, B)` est une **moyenne pondérée** (`weightedMean`) des neuf termes ci-dessous. Un terme **absent** (donnée manquante, champ masqué, non autorisé) est **neutralisé** : son poids est retiré et les poids restants sont renormalisés. Il ne pénalise jamais le candidat.

```text
F(A,B) = weightedMean[
  (0.20, interest),
  (0.15, culture),
  (0.15, language),
  (0.12, community),
  (0.10, graph),
  (0.10, geo),
  (0.08, activity),
  (0.05, communication),
  (0.05, completeness)
]
```

### Termes

```text
interest  = weightedMean[(2, J(values)), (1, J(criteria))]
culture   = weightedMean[
              (2, countryEq),            // pays égal, uniquement si visible des deux côtés
              (1, eq(diaspora)),         // champs textuels scalaires : égalité normalisée
              (1, eq(preference)),
              (1, eq(familyQuiz))
            ]
language  = J(languages)
community = J(tribeIds)
graph     = 1 - exp(-0.4 * min(mutual, 20))
geo       = exp(-d/25)   si localisation autorisée et d ≤ 50 km, sinon ABSENT
activity  = weightedMean[
              (0.55, 2^(-ageDays/30)),
              (0.30, 1 - exp(-0.8 * min(sharedRsvp, 5))),
              (0.15, logPopularity)
            ]
logPopularity = clamp01(log1p(n) / log1p(10000))   // n = followersCount du candidat
communication = structurellement indisponible pré-follow : toujours ABSENT, renormalisé sur les 8 autres termes
completeness  = filled / 9
```

Précisions :

- `J(x)` = indice de Jaccard des ensembles normalisés (minuscule, sans accents) : `|A ∩ B| / |A ∪ B|`. Si l'un des deux ensembles est vide, le terme est **absent** (neutralisé), pas nul.
- `eq(x)` = égalité sur texte scalaire normalisé (NFD, sans accents, minuscules) ; **absent** si l'un des deux champs est vide. `diaspora`, `preference` et `familyQuiz` sont des colonnes `text` et non des tableaux : c'est `eq()`, pas `J()`, qui est calculé.
- `mutual` = nombre de suivis mutuels (personnes suivies à la fois par A et par B), comptés au retrieval S1 ; le terme `graph` sature à 20 et dans le temps (`1 - exp(-0.4·x)`), pour qu'un compte très connecté ne domine pas automatiquement.
- `d` = distance Haversine en km. `geo` n'existe que si la localisation est autorisée et `d ≤ 50 km` ; sinon le terme est absent. La géographie ne filtre jamais : elle ne fait que moduler le score.
- `ageDays` = âge en jours du signal d'activité retenu dans le terme de fraîcheur `2^(-ageDays/30)` (décroissance, demi-vie 30 jours).
- `sharedRsvp` = nombre d'événements avec RSVP partagé (`going` ou `interested` — le RSVP `interested` est conservé).
- `communication` : le poids (0.05) existe dans la grille mais le terme est **structurellement indisponible** au moment de la suggestion : il vaut toujours **ABSENT** et la moyenne pondérée renormalise sur les huit autres termes. Ce n'est pas un simple gel en attente d'un câblage ; le cas d'usage « suggérer des personnes à suivre » ne dispose d'aucune source de communication par paire. Preuve par les sources examinées :
  - les candidats proviennent des sources S1–S7 : ce sont des connaissances de 2ᵉ degré que le lecteur ne suit **pas encore**. Dans le flux social, la conversation 1:1 naît **après** le follow (cf. « follow significatif » plus bas : follow → premier message → réponse, puis conversation durable). Il n'existe donc aucun échange A↔B au moment où la suggestion est calculée ;
  - `relationship_memories` (V1 `0014`, V2 `0015`) est indexée par `conversation_id`, **jamais par paire** : aucune colonne A/B. Ses compteurs (`relationship_memory_runs.analyzed_message_count`, `relationship_memory_phases.message_count`, `metadata.participationRatio`, réciprocité V2 repliée dans `importance`) sont des agrégats **par conversation**, pas un signal directionnel borné [0,1] par paire. Sans conversation préalable entre A et B, la table est vide pour cette paire ;
  - `conversations`/`messages` 1:1 ne sont créés que par un match ou une demande acceptée **Love** (domaine séparé, qui ne crée jamais de follow — `CONSENT_TRUST_SAFETY.md`), ou par une création manuelle incidente (aucune source systématique pour le vivier 2ᵉ degré, et les conversations de groupe ne sont pas un signal de paire). Aucun flag de consentement n'autorise aujourd'hui l'usage de signaux de conversation dans le score follow (cf. P2 dans `RECOMMANDATIONS_AMIS_PARAMETRES.md`) ;
  - `love_matches` A↔B relève du domaine Love (non modifié ici) et serait un proxy de relation, pas une mesure de communication.
  Aucune source n'est simultanément réelle, bornée par paire, disponible au moment de la suggestion et autorisée : le terme reste ABSENT. Ne brancher que si une telle source apparaît — sans inventer de proxy (popularité déguisée, match Love déguisé) et sans modifier la renormalisation.
- `filled` = nombre de champs de profil remplis parmi les 9 champs retenus pour le calcul de complétude.

Plancher explicite : `activity` et `completeness` sont toujours définis (terme RSVP/popularité à 0 et `filled/9`). Le score reste donc toujours comparable, même sans aucun chevauchement : il se réduit alors à `0.08·activity + 0.05·completeness`. Ce plancher exprime la confiance dans le profil, pas une similarité, et ne déclenche aucune raison.

## Reranking — MMR, diversité, sérendipité

Après le score `F`, la liste finale (20 suggestions) est construite par reranking :

```text
MMR(x) = 0.75 * F(x) - 0.25 * maxSim(x, sélectionnés)     // λ = 0.75 sur la pertinence
```

Plafonds de diversité appliqués pendant la sélection gloutonne :

| Contrainte | Plafond |
|---|---|
| Même ville | 3 par ville |
| Ville inconnue | 6 |
| Même tribu « principale » du candidat | 4 |
| connecteur commun (`sameConnector`, premier ami commun) | 8 |

Sérendipité : sur les 20 places, **2** sont réservées à des profils inattendus mais plausibles, avec `F ≥ 0.2`, issus notamment de l'exploration déterministe S7. Le système ne montre jamais quelque chose d'aléatoire simplement pour être « différent ».

## Raisons affichées

Chaque raison affichée provient **uniquement** d'une feature réellement utilisée dans le score de ce candidat, et uniquement si le sous-score correspondant est `≥ 0.2`.

Exemples valides :

- « 3 intentions/valeurs communes » (issu de `interest`) ;
- « vous partagez une tribu » (issu de `community`) ;
- « vous parlez une même langue » (issu de `language`) ;
- « suivi par plusieurs personnes que vous suivez » (issu de `graph`) ;
- « vous participez au même événement » (issu de `activity` / `sharedRsvp`).

Ne jamais inventer une raison : pas de raison sur un terme absent, masqué ou sous le seuil de 0.2. Le champ `reason` du DTO reprend la première raison scorée (ou une chaîne vide) : aucune raison « Nouveau sur l'app » dérivée de `createdAt`.

## Données sensibles — jamais dans le score ni dans les raisons

Exclues du score, du retrieval-classant et des raisons, même si elles existent en base :

- ethnie ;
- région / village des racines ;
- résidence inférée par IP (`residenceCountry/Region/City` et source) ;
- niveau, XP, `glow` et tout proxy de « valeur » (`level`, `xp`, …) ;
- situation amoureuse masquée par `relationshipStatusVisibility`.

Le pays d'origine (`country`) n'entre dans `culture` que s'il est **visible** (`countryVisibility` autorisé) ; sinon `countryEq` est absent. Les filtres de confidentialité s'appliquent **avant** le scoring, jamais après.

Limitation connue : les flags de relation `nearby` utilisés par `discoverableFieldsFor()` / `viewableFieldsFor()` sont déduits des coordonnées stockées, sans rejouer `locationSharingEnabled`, le mode fantôme ni l'audience (comportement historique aligné sur `canDiscover()`). Le terme de score `geo`, lui, reste strictement conditionné à la source autorisée S5. Ne pas élargir ce flag sans refonte partagée du consentement.

## Cache et préchauffage

- Clé de cache : `follows:suggestions:v2:<userId>` ; index inverse : `follows:suggestions:v2:by-user:<candidateId>`
- TTL : 900 s (15 min) pour le cache-aside à la demande, 86400 s (24 h) pour le préchauffage cron.
- Préchauffage par cron : le job nightly recalcule et **stocke** les listes au lieu de jeter le résultat.
- Invalidation immédiate sur follow / unfollow / accept / decline / block / dismiss / privacy / changement de consentement / localisation / mise à jour du profil. L'index inverse supprime aussi les listes des viewers ayant eu l'utilisateur comme candidat.

## Feedback et mesure

Événements qui alimentent l'apprentissage :

```text
impression → profile_open → follow → follow_accepted / follow_declined
→ first_message_sent → first_message_replied → conversation_qualified
→ dismiss / unfollow / mute / block / report
```

Le succès n'est **pas** le CTR, la durée de session ni le nombre brut de follows. La métrique cible est le **follow significatif** : un follow conservé dans le temps, suivi d'un premier message et d'une réponse, d'une conversation durable le cas échéant, et sans block/report. Mesures associées : taux d'acceptation des demandes (`PENDING` → `ACCEPTED`), premier message, réponse, absence de report/block, diversité de la liste servie, latence.

## Relation avec Love

Love et les suggestions de follow partagent le feature store, le graphe, les embeddings, la culture engine, le consentement et la sécurité — mais ce sont deux moteurs distincts :

```text
Follows = compatibilité sociale / culturelle pour suivre une personne
Love    = compatibilité romantique réciproque (majeurs 18 ans, consentement propre)
```

Un utilisateur ne doit jamais être automatiquement converti en prospect Love parce qu'il est une bonne suggestion de follow.

## Modules d'implémentation

- `backend/src/modules/follows/follow-suggestion.*.ts` — retrieval S1–S7, filtres durs, features, score `F`, MMR/diversité, raisons, cache `follows:suggestions:v2` et son index inverse.
- Routes follow existantes : `backend/src/modules/follows/follows.routes.ts`.
- Transitions follow / compteurs : `backend/src/modules/users/users.service.ts`.

## Références

- Reciprocal recommendation literature : https://doi.org/10.1016/j.inffus.2020.12.001
- GraphSAGE : https://arxiv.org/abs/1706.02216
- LightGCN : https://arxiv.org/abs/2002.06755
- SocialLGN : https://doi.org/10.1016/j.ins.2022.01.001
- Diversity survey : https://doi.org/10.1016/j.knosys.2017.02.009
