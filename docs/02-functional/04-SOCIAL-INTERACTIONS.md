# Interactions sociales : publications, fils, abonnements

## Objectif

Expliquer la couche « réseau social » du produit : publier, réagir, suivre, découvrir des contenus — et comment le fil est alimenté.

## Publications et contenus (CONFIRMÉ)

- **Publications** texte et médias (images, vidéos, audio téléversés via URL présignées MinIO), publiées dans le fil général ou dans une Tribu.
- **Commentaires, réactions (likes), sondages, événements, stories** éphémères.
- **Cartes culturelles** : contenus culturels structurés (module `culture-cards`).

Chaque contenu est rattaché à un auteur, horodaté, et soumis à la modération (signalement possible ; file `moderation.scan` pour certains contenus — portée partielle, voir `02-functional/13-BUSINESS-RULES.md`).

## Le fil d'accueil (feed)

Le fil repose sur un **fanout** : à la publication, le contenu est distribué dans les fils de ses abonnés via des ensembles triés Redis (ZSET), les compteurs sont accumulés dans Redis puis flushés vers PostgreSQL ; une file `feed.fanout` traite la distribution en arrière-plan. Les onglets Fil / Populaire / Nouveautés correspondent à des tris et fenêtres distincts. Les algorithmes détaillés (plans dans `docs/FEED_RANKING_ALGORITHM.md`) relèvent de la **spécification interne** — le code fait foi pour l'implémentation effective.

Conséquence pratique : un contenu peut être visible presque immédiatement pour son auteur, mais sa propagation aux abonnés est **asynchrone** (délai court, non garanti à la milliseconde).

## Abonnements (Follow/Following)

- Suivre un profil **public** est immédiat ; suivre un profil **privé** crée une demande (`PENDING`) que la personne accepte ou refuse.
- La relation est **asymétrique et indépendante de Love** : suivre ne crée aucun match, et un match Love ne crée aucun suivi.
- Le blocage révoque l'accès aux conversations et prime sur les relations existantes, côté serveur.

Algorithme de suggestions d'abonnements : plans internes (`docs/FOLLOWS_ALGORITHM.md`) ; éligibilité filtrée par âge et consentements dans le code (`follow-suggestion.eligibility.ts`).

## Interactions et signaux

Likes, commentaires, partages et participations alimentent compteurs et notifications. Des événements analytiques sont émis (`docs/ANALYTICS_EVENTS.md` — inventaire interne, activation et destination à confirmer avant tout usage public).

## Exemple concret

Kwame publie une photo de fête traditionnelle dans sa Tribu. Le fanout pousse la publication dans les fils de ses abonnés ; les modérateurs de la Tribu et les membres peuvent commenter ; un membre la signale depuis son menu d'actions — le signalement rejoint la file des modérateurs de la Tribu (premier niveau) et, le cas échéant, la plateforme.

## Limites

- Le classement exact du fil (pondérations) n'est pas décrit publiquement et ne doit pas être promis aux utilisateurs.
- La suppression d'un contenu par son auteur, sa modération ou la suppression du compte suit les chemins documentés en `04-data-security/07-DATA-EXPORT-AND-DELETION.md` (nettoyage asynchrone des fichiers).
