# Vue d'ensemble du produit

## Objectif

Présenter MyCultureMatch à une personne qui ne le connaît pas : ce que c'est, à qui ça s'adresse, et comment la plateforme répond concrètement à un besoin.

## Ce qu'est MyCultureMatch

MyCultureMatch est une **plateforme sociale interculturelle** : un réseau social où les membres partagent leurs traditions, leurs langues et leurs expériences, créent ou rejoignent des communautés appelées **Tribus**, échangent par messagerie privée, et peuvent activer **Love**, une fonctionnalité de rencontre distincte des relations sociales classiques. Une carte de proximité optionnelle et des suggestions personnalisées complètent l'ensemble.

Ce n'est ni un réseau social généraliste livré tel quel, ni une simple application de rencontre : c'est un produit construit autour d'une idée précise — les cultures et les communautés d'origine sont un **point de connexion**, pas un simple champ de profil.

## Le problème de départ

Les plateformes sociales classiques organisent les relations autour de ce que les gens *consomment* (contenus, centres d'intérêt) ou de ce qu'ils *sont* juridiquement (identité, localisation). Les affinités culturelles — langue maternelle, traditions familiales, pays d'origine, fêtes, cuisine, musique, récits — y sont au mieux des centres d'intérêt parmi d'autres, souvent réduites à des hashtags. Pour une personne mobile, diaspora ou simplement curieuse d'autres cultures, il est donc difficile de :

- trouver des personnes avec lesquelles **partager une culture** ou en découvrir une autre dans un cadre vivant (communautés actives, événements, échanges quotidiens) ;
- **échanger autrement** que par le like : conversations suivies, communautés structurées, mémoire des échanges ;
- **rencontrer** en gardant le contrôle : qui peut me trouver, me suivre, me contacter ou m'aimer sur Love relève de réglages explicites, appliqués côté serveur.

## La solution proposée

MyCultureMatch répond par une combinaison cohérente :

1. **Des profils culturellement renseignés** : origines déclarées (« racines »), langues, pays, intention et situation — uniquement ce que la personne choisit de remplir.
2. **Des Tribus** : des communautés thématiques ou culturelles, gouvernées par un administrateur et des modérateurs, avec leurs propres règles — l'unité sociale centrale de la plateforme.
3. **Des relations à deux dimensions séparées** : le **suivi** (social) et **Love** (rencontre, 18 ans et plus), indépendants l'un de l'autre, chacun régi par ses propres consentements.
4. **Une messagerie privée temps réel**, avec des protections (blocage prioritaire, anti-spam, limitation de débit) et une mémoire relationnelle optionnelle qui aide les participants à retrouver le fil de leurs échanges.
5. **Une découverte située** (carte de proximité, partage de position volontaire et temporaire) et des **suggestions personnalisées** fondées sur les informations fournies par les membres.

## Pour qui

Le produit s'adresse aux personnes qui veulent vivre leurs affinités culturelles en ligne : membres de diasporas, personnes multiculturelles ou mobiles, curieux d'autres cultures, organisateurs de communautés culturelles. L'accès général est réservé aux 16 ans et plus ; Love aux 18 ans et plus (voir `02-functional/02-ACCOUNT-AND-AUTHENTICATION.md` et le registre des validations pour la portée juridique de ces seuils).

## Ce que ce document n'est pas

Aucune étude de marché, aucun chiffre d'utilisateurs et aucune promesse commerciale ne sont affirmés ici : le dépôt ne contient pas d'étude de marché formelle (`03-MARKET-AND-CONTEXT.md` le documente). Les intentions métier sont distinguées des fonctionnalités démontrées dans le code.

## Références

- Vision et stratégie interne : `docs/LAUNCH_STRATEGY.md`, `docs/ROADMAP.md`, `docs/BACKLOG_USER_STORIES.md` (à lire comme des intentions, le code fait foi).
- Fonctionnement détaillé : `docs/02-functional/`.
- Documents publics : `/conditions`, `/confidentialite`, `/regles`.
