---
title: Recherche et Explorer
description: Recherche Meilisearch, explorer classique ou V2, cartes culturelles et traduction.
sidebar_position: 8
---

# Recherche et Explorer

## Recherche globale

`GET /api/search?q=...&type=users|posts|tribes` interroge Meilisearch avec tolérance aux fautes de frappe. L'authentification est optionnelle : les visiteurs peuvent chercher publiquement selon le type demandé.

Entités indexées : utilisateurs (nom, pseudonyme, bio, pays), posts (texte, hashtags), tribus (nom, thématique, description). L'indexation est asynchrone via le worker `search.index` à chaque publication, édition ou suppression.

La pertinence est ajustée par le module `search-relevance.ts` (classement, bonus de correspondance exacte, filtres).

## Explorer

`GET /api/explore` renvoie les recommandations de découverte. Au démarrage, `app.ts` choisit le moteur :

- `FEATURE_EXPLORE_V2=false` (défaut) : moteur classique (`explore/`).
- `FEATURE_EXPLORE_V2=true` : orchestration V2 (`recommendation/orchestration/explore-v2.routes.ts`), avec retour explicite sur les tribus (`POST/DELETE /api/explore/tribes/:tribeId/feedback`).

## Cartes culturelles

`GET /api/culture-cards` liste les cartes culturelles curées (traditions, fêtes, rituels) utilisées dans le feed et l'onboarding. Voir le service front `cultureCardsService.ts`.

## Traduction

`POST /api/translation/translate` traduit un texte à la demande (bouton « traduire » des posts et commentaires). Le corps est validé par `translateSchema` ; le fournisseur dépend de la configuration IA du backend.

## Géographie statique

Les listes de pays, régions et villes utilisées par les formulaires sont servies sans base de données :

- `GET /api/geo/countries`
- `GET /api/geo/states/:countryCode`
- `GET /api/geo/cities/:countryCode[/:stateCode]`
