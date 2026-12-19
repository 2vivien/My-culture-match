---
title: Suggestions de personnes
description: D'où viennent les personnes qu'on vous propose de suivre.
sidebar_position: 6
---

# Suggestions de personnes

## En une phrase

La page des abonnements vous propose des personnes à suivre en combinant plusieurs sources, puis en notant chaque candidat selon sa proximité avec vous, avant d'équilibrer la liste finale.

## Première étape : rassembler des candidates

Plusieurs sources indépendantes alimentent la liste, chacune bornée pour garder le calcul raisonnable :

- **Les amis de vos amis** : les personnes suivies par des comptes que vous suivez déjà, avec le nombre de connaissances communes.
- **Les nouveaux profils** : les membres récemment inscrits avec un profil complet, pour que la nouveauté ait sa chance.
- **Les communautés partagées** : les membres des communautés que vous avez rejointes.
- **Le vivier d'affinité** : les profils dont les valeurs et les langues recoupent les vôtres.
- **L'exploration** : quelques profils plus éloignés, choisis de façon déterministe à partir du reste du vivier, pour que vos suggestions ne se referment jamais complètement sur vous-même.

## Deuxième étape : écarter avant de noter

Avant tout calcul, des **filtres durs** retirent les candidates impossibles : vous-même, les personnes que vous suivez déjà, celles que vous avez écartées, les comptes bloqués ou bannis, les profils qui ne souhaitent pas être découverts, et les profils incomplets ou mineurs. Ce tri se fait avant les notes : une personne écartée ne peut pas revenir par la qualité de son score.

## Troisième étape : noter chaque dimension

Chaque candidate reçoit des notes séparées, chacune entre zéro et un, puis une note totale par **moyenne pondérée** :

- **Centres d'intérêt** : la part de vos valeurs et de vos critères communs, mesurée par l'**indice de Jaccard** : les éléments partagés divisés par l'ensemble des éléments des deux profils réunis. C'est la réponse simple à « combien de centres d'intérêt avons-nous en commun, rapporté à tout ce que nous avons chacun ? ».
- **Culture** : pays déclaré, diaspora, préférences culturelles et réponses au petit questionnaire familial, seulement si les deux profils les renseignent.
- **Langues** : les langues communes, par le même indice de partage.
- **Communauté** : les communautés communes.
- **Réseau** : le nombre de connaissances communes, avec une courbe de saturation : la première connaissance commune compte beaucoup, la dixième ajoute peu.
- **Proximité** : seulement si les deux côtés ont autorisé le partage de position. Sinon, cette dimension est simplement absente du calcul.
- **Activité** : la récence de sa dernière connexion, qui décroît exponentiellement (elle est divisée par deux à intervalles réguliers), les événements auxquels elle a participé, et sa popularité en courbe logarithmique.
- **Complétude du profil** : un profil bien rempli inspire davantage confiance dans la comparaison. Ce n'est pas une récompense de popularité, c'est une mesure de fiabilité du score.

Principe essentiel : **une dimension absente des deux côtés est ignorée, elle ne vaut jamais zéro**. Si vous ne déclarez aucune langue, la dimension « langues » ne vous pénalise pas, elle n'entre simplement pas dans le calcul.

## Quatrième étape : équilibrer la liste

La liste finale n'est pas un simple podium des meilleures notes. Un algorithme d'**équilibrage par diversité** choisit les suggestions une à une, en arbitrant entre la pertinence et la ressemblance avec ce qui est déjà retenu : deux profils presque identiques ne prennent pas deux places. Des plafonds évitent aussi de concentrer la liste sur une seule ville ou une seule communauté. Enfin, quelques places sont réservées à l'**exploration** : des profils un peu plus éloignés, pour que vos horizons s'ouvrent plutôt que de se refermer.

Chaque suggestion peut afficher **ses raisons** en langage simple : valeurs communes, langues communes, communautés communes, nombre de connaissances communes. Vous savez pourquoi une personne vous est proposée.

:::info Ce que l'algorithme ne fait jamais
Il ne lit pas vos conversations pour suggérer des personnes, il n'utilise pas de champs sensibles que vous n'auriez pas choisi de montrer, et la proximité n'entre dans le calcul que si vous avez autorisé le partage de position.
:::

## Ce que vous pouvez faire

Suivez, écartez ou ignorez les suggestions : l'écartement est définitif pour cette personne. Remplissez votre profil (valeurs, langues, communautés) pour des suggestions plus justes, et bloquez qui vous voulez hors de votre expérience.

## Les limites

Les suggestions reposent sur ce que les profils déclarent. Un profil peu rempli inspire moins confiance et peut ne pas être proposé, même si la personne vous ressemblerait. Et parce que la liste est équilibrée pour la diversité, la personne la mieux notée n'est pas toujours en tête : l'ordre final est un compromis entre pertinence et variété.
