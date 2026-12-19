---
title: Base de données
description: PostgreSQL, Drizzle ORM, schéma unique et accès aux données.
sidebar_position: 1
---

# Base de données

## Choix techniques

- **PostgreSQL 16** : base principale (Neon en production selon `stack.md`, Docker en local).
- **Drizzle ORM** (`drizzle-orm` + `drizzle-kit`) : ORM TypeScript-first, SQL généré explicite, migrations dans `backend/drizzle/`.
- **Pilote** : `postgres` (connexions typées, pool configurable via `DATABASE_POOL_SIZE`, défaut 20).

## Schéma

Le schéma Drizzle est centralisé dans `backend/src/infrastructure/database/schema.ts` (une trentaine de tables via `pgTable`, dont profils et vecteurs, réglages, tribus et règles, profils Love, conversations, qualité communauté, événements produit, etc.).

Les services métiers (`*.service.ts`) effectuent les requêtes via Drizzle ; les routes et contrôleurs ne contiennent pas de SQL métier.

## Accès et reproductibilité

- `npm run migrate --prefix backend` : applique les migrations du journal.
- `npm run migrate:generate --prefix backend` : génère une migration depuis le schéma (voir l'avertissement sur les snapshots dans la page [migrations](./migrations.md)).
- `npm run studio --prefix backend` : Drizzle Studio (exploration locale, jamais en production publique).

## Scalabilité prévue (conception)

La spécification de référence (`stack.md`, section base de données) prévoit : identifiants triables chronologiquement (UUID v7 ou snowflake), partitionnement des tables chaudes (notifications, messages, posts, follows), réplicas de lecture pour le feed et les profils, et pooler de connexions. Ces points relèvent de la conception : vérifiez le schéma réel avant de les tenir pour acquis en production.
