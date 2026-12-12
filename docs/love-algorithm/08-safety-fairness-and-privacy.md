# 08 — Sécurité, consentement, équité et confidentialité

## 1. Le ranking ne remplace jamais la policy

Pipeline obligatoire :

```text
candidate retrieval
  ↓
age / ban / block
  ↓
consent
  ↓
Love enabled
  ↓
visibility
  ↓
hard preferences
  ↓
ranking
```

Un excellent score ne doit jamais permettre à un candidat interdit de remonter.

## 2. Trust score séparé

Créer un score interne de qualité du compte, sans l'afficher comme « valeur humaine ».

Signaux possibles :

- ancienneté du compte ;
- profil complété ;
- email/phone verification ;
- cohérence d'activité ;
- signalements confirmés ;
- spam ;
- comportements automatisés ;
- sanctions.

Le trust score peut servir à réduire l'exposition d'un compte suspect, mais ne doit pas devenir une discrimination opaque.

## 3. Hard safety gates

Exemples :

```text
if blocked(A,B): reject
if banned(B): reject
if age(B) < 18: reject
if !loveEnabled(B): reject
if !loveProposalAllowed(B): reject
if consentPolicyDenies(A,B): reject
```

## 4. Fairness

Les systèmes de recommandation peuvent créer des biais d'exposition et de popularité. Les travaux de synthèse sur l'équité recommandent de considérer à la fois pertinence, exposition, groupes et contexte. [1][2]

Pour Love, mesurer au minimum :

- distribution des impressions ;
- taux d'ouverture par groupe ;
- taux de like ;
- taux de match ;
- taux de conversation ;
- taux de signalement ;
- couverture des profils.

## 5. Popularity bias

Sans correction :

```text
popular → more impressions → more likes → more popular
```

Introduire une régularisation de popularité :

```text
S_pop_corrected = S_relevance - λ log(1 + impressions)
```

Le terme ne doit pas punir artificiellement les profils appréciés ; il doit seulement empêcher qu'une popularité historique domine complètement la pertinence.

## 6. Calibration

Un score 90 doit avoir une signification stable dans le temps.

Mesurer :

- reliability curve ;
- Brier score pour les probabilités ;
- Expected Calibration Error ;
- calibration par segment lorsque cela est nécessaire.

## 7. Privacy

Les données de matching sont potentiellement intimes.

Principes :

- data minimization ;
- purpose limitation ;
- retention limitée ;
- suppression ;
- chiffrement en transit et au repos ;
- logs sans contenu sensible ;
- accès administratif audité ;
- pas de données privées dans les explications publiques.

**Données internes du moteur vs affichage (implémentation livrée).** Les réglages de visibilité de champs (`country`, `photos`, `profile`) gouvernent l'**affichage** envoyé au client, pas les calculs internes du moteur — qui n'est pas un autre utilisateur. Le pays d'origine brut est donc lu en interne (`internalCountry`) pour deux usages seulement : respecter un critère de pays explicite de la personne qui cherche, et le quota pays du reclassement. Il n'est jamais utilisé comme preuve de compatibilité (« même pays » ne donne aucun bonus), n'entre ni dans les raisons, ni dans le breakdown, ni dans les jetons de redondance, et le DTO candidat conserve le pays masqué quand la personne l'a caché. En revanche, les autorisations d'interaction (bannissement, blocage, âge légal, compte Love activé) et l'opt-in de géolocalisation GPS restent des politiques non négociables, inchangées.

Sans questionnaire Love valide, les critères essentiels du profil général entrent dans le repli souple (valeurs canonisées, jamais non négociables) ; avec un questionnaire, ils sont ignorés au profit des réponses Love.

**Contexte culturel déclaré lu en interne (implémentation livrée).** Comme le pays interne, les champs que la personne a elle-même déclarés sont lus par le moteur — qui n'est pas un autre utilisateur — comme une lecture souple et non éliminatoire de la composante culture, sans jamais être affichés (ni DTO, ni breakdown, ni raisons détaillées ; seul le motif générique « Contexte culturel proche » à partir de 0,75) : ethnie, région et village d'origine (égalité stricte normalisée ; valeurs différentes neutres, jamais pénalisantes au-delà du neutre), résidence **déclarée** pays/région/ville lorsque sa source est `user` uniquement — la résidence détectée par IP n'est jamais utilisée comme preuve et la distance reste le GPS partagé seul — et situation amoureuse par groupes de codes (même groupe 1, groupes différents 0,35, jamais d'exclusion).

**Toujours refusés pour le scoring**, parce qu'ils ne mesurent pas une préférence ou un contexte déclaré pertinent, ou parce qu'ils exposent des tiers : `situationDetails` (nom, date et identifiant du/de la partenaire), `roots` (redondant avec les champs d'origine déjà lus), préférence culturelle générale, quiz familial (`familyQuiz`, qui ne mesure aucun accord familial réel) et `seeking` (un usage en scoring créerait un filtre caché). La profession (`occupation`) n'est pas chargée par le scoring V2 : elle reste une information de profil affichée ailleurs, sans aucun usage score — un métier n'est pas un centre d'intérêt.

## 8. Conversations

Le système ne doit pas donner à un utilisateur :

> « Nous savons que cette personne a dit X à quelqu'un. »

Il doit plutôt produire une explication générale :

> « Vous avez plusieurs intérêts communs autour du voyage et des langues. »

## 9. Explicabilité

Chaque carte doit pouvoir être expliquée par les signaux autorisés :

```text
+ valeurs compatibles
+ objectif relationnel proche
+ intérêts communs
+ langues compatibles
+ distance compatible
```

Pas :

```text
« L'IA pense que vous êtes faits l'un pour l'autre. »
```

## 10. Fairness-aware reranking

Une fonction de ranking peut combiner pertinence et diversité :

```text
Score_final = relevance - λ redundancy + μ novelty
```

Les paramètres doivent être contrôlés et mesurés.

## 11. Human moderation

Le modèle ne doit pas prendre seul les décisions de sanctions lourdes.

Architecture :

```text
AI signal
   ↓
risk score
   ↓
automatic low-risk action
   ↓
moderator review for serious action
```

## Sources

1. *Fairness in Recommender Systems: Evaluation Approaches and Assurance Strategies*, ACM TKDD. https://doi.org/10.1145/3604558
2. Deldjoo et al., *Fairness in recommender systems: research landscape and future directions*. https://link.springer.com/article/10.1007/s11257-023-09364-z
3. Jin et al., *A survey on fairness-aware recommender systems*. https://doi.org/10.1016/j.inffus.2023.101906
