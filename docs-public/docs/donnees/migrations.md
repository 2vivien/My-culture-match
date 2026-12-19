---
title: Migrations Drizzle
description: Journal, snapshots partiels et migrations écrites à la main.
sidebar_position: 2
---

# Migrations Drizzle

:::warning Piège connu du dépôt
Les fichiers SQL de `backend/drizzle/` vont jusqu'à `0062_close_friends.sql` et sont référencés dans `meta/_journal.json`, mais les snapshots `meta/` s'arrêtent bien avant (derniers snapshots présents : `0020`, `0021` selon le dépôt). Les migrations récentes sont donc écrites à la main.
:::

## Conséquence pratique

`drizzle-kit generate` part d'un snapshot obsolète et peut produire un SQL incohérent avec les migrations manuscrites déjà appliquées. Avant d'appliquer une migration générée :

1. Relisez intégralement le SQL généré.
2. Comparez-le au journal `meta/_journal.json` (ordre, tags, idx).
3. Essayez la migration sur une base jetable.
4. Lancez le contrôle dédié : `npm run check:migrations --prefix backend` (`scripts/check-migrations.ts`) puis `npm run migrate --prefix backend`.

En CI, le job de tests unitaires exécute `check:migrations` puis `migrate` avant les tests, avec les services réels (Postgres, Redis, Meilisearch, S3 de test).

## Scripts hors journal

Certains fichiers `people-nearby-*.sql` sont des scripts hors journal : ils ne sont pas rejoués par `drizzle-kit migrate` et doivent être appliqués manuellement après analyse.

## Convention

- Une migration = un fichier SQL horodaté/indexé de façon monotone, avec une entrée correspondante dans `_journal.json`.
- Les migrations 0020 à 0033 (selon l'audit du dépôt) n'ont pas été éprouvées sur une base de production réelle : testez-les sur une base jetable avant tout déploiement.
- La production est migrée au déploiement (`npm run migrate:prod`, qui exécute `node dist/migrate.js` après le build).

Voir aussi la convention interne `docs/MIGRATIONS.md`.
