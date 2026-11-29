# Base de données — Migrations

> **Convention réelle (à jour au 29/11/2026).** Les migrations récentes sont **écrites à la main** : `drizzle-kit generate` part d'un snapshot obsolète (snapshots `meta/` arrêtés à `0010`). Le journal `_journal.json` est versionné et référence les migrations jusqu'à `0033`. Voir [`docs/MIGRATIONS.md`](../../../docs/MIGRATIONS.md) (racine) et `npm run check:migrations`.

## Outil

**Drizzle Kit** — utilisé pour l'inspection et la génération initiale, mais les migrations sont maintenues à la main.

```bash
# Générer une migration à partir des changements de schéma (à vérifier avant application)
npm run migrate:generate          # → drizzle/XXXX_name.sql

# Appliquer les migrations (ordre chronologique)
npm run migrate
```

- Le dossier de sortie est `drizzle/` (`drizzle.config.ts` : schema → `src/infrastructure/database/schema.ts`, dialect `postgresql`).
- En dev, la DB cible est celle de `DATABASE_URL` (docker-compose `postgres:16-alpine`).
- En prod : **jamais de migration manuelle** — uniquement via le pipeline CI (dry-run + apply).

## Workflow recommandé

1. Modifier `schema.ts`.
2. Écrire la migration SQL à la main dans `drizzle/XXXX_name.sql` et l'ajouter au `_journal.json`.
3. Vérifier avec `npm run check:migrations` (cohérence journal / fichiers).
4. Tester localement avec `npm run migrate`.
5. En CI : `npm run migrate:generate -- --name ci-check` (valide que le schéma est cohérent) puis `npm run migrate`.

## Règles

- Toujours versionner les fichiers de migration générés/écrits à la main.
- Un commit = une migration (ou zéro si le schéma n'a pas changé).
- Ne pas éditer à la main une migration déjà appliquée ; en créer une nouvelle.
- Backup Neon avant chaque migration de prod ; rollback = migration inverse documentée.
- Les scripts `people-nearby-*.sql` sont hors journal : à ne pas appliquer via `migrate`.

## Journal

Le journal de migrations est dans `drizzle/meta/_journal.json` (versionné). Les snapshots s'arrêtent à `0010` ; les migrations `0011` à `0033` sont écrites à la main. La dernière migration est `0033_posts_vocabulary.sql`. Les fichiers `people-nearby-*.sql` sont des scripts hors journal.
