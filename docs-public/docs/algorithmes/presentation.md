---
title: Nos algorithmes, en clair
description: La carte de tous les algorithmes de My Culture Match, expliqués simplement.
sidebar_position: 1
---

# Nos algorithmes, en clair

My Culture Match utilise plusieurs programmes de choix automatique, que nous appelons des algorithmes. Chacun répond à une question précise : dans quel ordre montrer le fil, quelles personnes suggérer, quelles rencontres proposer dans Love, quels résultats afficher quand vous cherchez. Cette section présente chacun d'eux, un par un, en langage simple et avec leurs principes mathématiques expliqués.

## La carte des algorithmes

| Algorithme | Sa question | Page dédiée |
|---|---|---|
| Le fil « Abonnements » | Quelles publications de mes proches montrer en premier ? | [Fil Abonnements](./fil-abonnements.md) |
| Le classement du fil | Dans quel ordre présenter les publications selon le tri choisi ? | [Classement du fil](./fil.md) |
| Les vecteurs culturels | Comment comparer des profils et des contenus entre eux ? | [Vecteurs culturels](./vecteurs-culturels.md) |
| Explorer et recommandations | Quelles communautés et quels contenus découvrir ? | [Recommandations](./recommandations.md) |
| Suggestions de personnes | Quelles personnes suivre en premier ? | [Suggestions de personnes](./suggestions-personnes.md) |
| Love | Quelles rencontres proposer, des deux côtés ? | [Comment Love propose des profils](./love.md) |
| Réglages Love | Que pouvez-vous ajuster vous-même ? | [Ce que vous pouvez régler dans Love](./love-reglages.md) |
| Recherche | Quels résultats correspondent le mieux à ma recherche ? | [Classement de la recherche](./recherche.md) |
| Personnes à proximité | Qui peut apparaître près de moi, selon nos accords ? | [Personnes à proximité](./personnes-a-proximite.md) |
| Notifications | Quelles alertes méritent votre attention ? | [Choix des notifications](./notifications.md) |
| Modération automatique | Quels contenus doivent être examinés avant diffusion large ? | [Modération automatique](./moderation.md) |
| Stories | Quelle story voir en premier ? | [Stories](./stories.md) |

## Les quatre principes mathématiques qui reviennent partout

Vous les retrouverez dans presque toutes les pages. Les voici en une phrase chacun.

**La note pondérée.** Chaque algorithme calcule plusieurs petites notes, par exemple la récence, les réactions ou la proximité de vos centres d'intérêt, puis les additionne en donnant plus d'importance aux unes qu'aux autres. Le total décide de l'ordre d'affichage. Nous ne publions jamais le détail de ces importances : ce sont des réglages internes, question d'efficacité et de protection contre les manipulations.

**La ramène à la même échelle.** Pour comparer des contenus différents, chaque note est ramenée entre zéro et un. Une publication très récente et une autre très réagie peuvent ainsi être comparées équitablement, comme deux élèves notés sur la même échelle de vingt.

**Les rendements décroissants.** Doubler les réactions ne double pas la note. Le programme utilise des courbes qui croissent vite au début puis doucement ensuite : passer de très peu de réactions à quelques-unes change beaucoup, passer de beaucoup à encore plus change peu. C'est ce qui évite qu'un seul contenu géant écrase tout le fil.

**La décroissance avec le temps.** Plus une publication vieillit, moins son ancienneté joue en sa faveur. La fraîcheur baisse progressivement, jamais d'un coup : un contenu reste rattrapable par ses réactions, mais il doit de moins en moins sa fraîcheur à son seul âge.

## À côté des notes : les filtres et la diversité

Deux mécanismes complètent les calculs partout où c'est utile.

- **Les filtres durs** : avant tout calcul, certaines personnes ou contenus sont écartés : profils bloqués, comptes qui ne souhaitent pas être découverts, contenus masqués par la modération, personnes déjà suivies. Un filtre ne se contourne pas avec une bonne note.
- **La diversité** : après le calcul, la sélection évite de vous montrer dix fois la même chose. Si les meilleures suggestions se ressemblent trop (même ville, même communauté, même sujet), l'algorithme équilibre la liste pour laisser une place à la découverte.

## Ce que vous gardez en main

Aucun algorithme ne décide à votre place. Vous suivez ou cessez de suivre, vous aimez ou vous passez, vous masquez, bloquez, réglez vos notifications et votre confidentialité. Chaque page de cette section indique vos leviers concrets.

:::info Notre règle de transparence
Nous expliquons la nature des calculs, les signaux utilisés et leurs effets pour vous. Nous ne publions jamais les pondérations exactes, les seuils internes ni les constantes : les dévoiler rendrait les systèmes manipulables et moins justes pour tout le monde.
:::
