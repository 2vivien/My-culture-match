# Fonctionnalités d'intelligence artificielle et de personnalisation

## Objectif

Distinguer ce que le système fait réellement avec des traitements automatisés — sans transformer des mécanismes techniques en promesses.

## Mémoire relationnelle (CONFIRMÉ)

Le module `relationship-memory` analyse les messages d'une conversation pour produire une **mémoire relationnelle** : phases de la relation (début, périodes positive/active/difficile), thèmes abordés (termes caractéristiques), scores d'activité et de tonalité, et représentations vectorielles des contenus (`relationship-memory.v2.ts:48-80`). L'analyse est bornée (nombre de messages pris en compte, phases récentes) et réservée aux participants.

- **Déclenchement** : la messagerie déclenche une actualisation de la mémoire à l'envoi de messages.
- **Affichage** : l'interface présente ces éléments aux participants (panneau de mémoire dans la conversation).
- **Export** : les conversations avec les agents IA et les données de mémoire associées figurent dans les catégories exportables du compte.

## Embeddings : local par défaut, externe conditionnel (CONFIRMÉ code / NON VÉRIFIÉ prod)

- Par défaut, le fournisseur de vecteurs est **local** : un hachage déterministe en 96 dimensions (`hash-96`, `relationship-memory.v2.ts:27`) — aucun contenu ne quitte alors l'infrastructure.
- Un fournisseur **externe** (compatible API OpenAI, URL de base configurable) n'est utilisé que si les variables d'environnement dédiées (`RELATIONSHIP_EMBEDDING_*`) sont définies (`:28-38`).
- **L'activation en production du fournisseur externe n'est pas démontrée** dans le dépôt : les documents publics le présentent comme conditionnel, avec marqueur (Privacy §6). Ne jamais affirmer que « toutes les conversations sont envoyées à un prestataire IA ».

## Personnalisation et recommandations

- Le moteur culturel (`culture-engine`) calcule des affinités et alimente suggestions, classements et batchs nocturnes (`culture-engine.batch`, `culture-engine.embedding`).
- Les plans d'algorithmes détaillés vivent dans `docs/` (`LOVE_CONVERSATIONAL_MATCHMAKING.md`, `RELATIONSHIP_MEMORY_*.md`, `EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md`) — **spécifications internes** ; seul le code fait foi pour le comportement effectif.
- Un service d'assistance IA côté frontend existe (`services/aiAssistService.ts`) ; son exposition effective aux utilisateurs finaux n'est pas établie ici et ne doit pas être promise sans vérification.

## Ce que l'IA ne fait pas (démontré/prudent)

- Elle **ne remplace pas la modération humaine** : la file `moderation.scan` traite certains contenus par des règles heuristiques ; la qualification est PARTIELLE (périmètre du worker non relu ligne à ligne en P4) et ne doit jamais être présentée comme une modération automatisée exhaustive ni une « IA de modération ».
- Elle **ne supprime pas** le consentement : les analyses respectent les participants et les bornes du module ; les réglages de visibilité priment.

## Risques et vigilance

- **Données** : les textes analysés sont des messages privés — leur traitement est décrit en `04-data-security/03-AI-AND-PERSONAL-DATA.md`, avec les questions ouvertes (base légale, fournisseur externe, conservation des vecteurs).
- **Explicabilité** : les scores affichés (activité, tonalité) sont des heuristiques internes, pas des vérités sur la relation ; l'interface doit le laisser entendre.
