---
title: Le classement du fil
description: Le score qui ordonne Best, Populaire, Récent et Tendance.
sidebar_position: 3
---

# Le classement du fil

## En une phrase

Pour les tris Best, Populaire et Tendance, chaque publication reçoit une note calculée à partir de plusieurs signaux, et le fil affiche les notes les plus fortes en premier.

## Les huit signaux de la note principale

La note du classement principal additionne huit petites notes, chacune ramenée entre zéro et un :

1. **Les réactions** : likes, commentaires et partages, avec un poids plus fort pour les commentaires que pour les simples vues. La note croît vite au début puis plafonne : c'est une courbe de saturation, qui fait qu'un contenu ne peut pas écraser les autres uniquement en accumulant des vues.
2. **L'affinité sociale** : êtes-vous membre des mêmes communautés que l'auteur ? Suivez-vous cette personne ?
3. **Les centres d'intérêt** : les sujets de la publication recoupent-ils ceux de votre profil ?
4. **La résonance culturelle** : la culture de la publication ressemble-t-elle à la vôtre ? Ce calcul compare les vecteurs culturels, expliqué dans [Vecteurs culturels](./vecteurs-culturels.md).
5. **La fraîcheur** : une publication récente part avec un avantage qui fond progressivement avec l'âge.
6. **La diversité** : un petit bonus récompense les contenus un peu différents de vos habitudes, pour éviter une bulle où tout se ressemble.
7. **La qualité du texte** : une publication avec un titre et un texte développés est légèrement favorisée par rapport à un contenu vide.
8. **Le filtre de sécurité** : si le contenu a été masqué par la modération, sa note tombe à zéro, quoi qu'il contienne. Une petite pénalité vise aussi les titres racoleurs ou indignés, qui cherchent la réaction plutôt que l'échange.

## Les autres tris, plus simples

- **Récent** : aucun calcul, la date décide seule, de la plus récente à la plus ancienne.
- **Populaire** : le nombre de réactions décide, avec une courbe logarithmique : passer de quelques réactions à beaucoup compte énormément, ajouter quelques réactions à un contenu déjà très populaire compte peu. Ainsi, les géants d'hier n'étouffent pas les succès d'aujourd'hui.
- **Tendance** (le fil des communautés, et le tri « Hot ») : mêmes réactions logarithmiques, combinées à la date. Le signe des réactions compte : un contenu massivement rejeté descend.
- **Best / Pour toi** : la note pondérée complète ci-dessus, qui tient compte de vous.

:::info Pourquoi des courbes plutôt que des totaux ?
Avec un simple total, la publication la plus vue gagnerait toujours. Les courbes de saturation et les logarithmes font la même chose que des marches d'escalier qui s'aplatissent : chaque nouvelle réaction compte, mais de moins en moins.
:::

## Ce que vous pouvez faire

Vos gestes nourrissent la note : aimer, commenter, partager ou enregistrer une publication renforce son poids pour les autres membres, et vos propres choix de suivis et de communautés orientent vos tris personnels. Masquer ou bloquer un auteur le retire de votre expérience, quel que soit son classement ailleurs.

## Les limites

La note récompense ce qui provoque des réactions, pas ce qui est juste ou profond : un contenu polémique peut monter vite. C'est pourquoi la diversité, la pénalité anti-racolage et le filtre de sécurité existent, et pourquoi le tri Récent, sans calcul, reste disponible pour voir tout dans l'ordre.
