---
title: Dépannage
description: Diagnostic des échecs fréquents au démarrage et à l'exécution.
sidebar_position: 1
---

# Dépannage

Chaque entrée suit le même format : symptôme observable, cause vérifiée, correction, confirmation.

## Le backend s'arrête immédiatement au démarrage

- **Symptôme** : le processus sort avec `[ENV] Configuration invalide` et la liste des champs fautifs.
- **Cause** : une variable obligatoire est absente ou invalide (`DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET` inférieur à 32 caractères, `BREVO_API_KEY` vide).
- **Correction** : copiez `backend/.env.example` vers `backend/.env`, renseignez les valeurs locales, relancez.
- **Confirmation** : le log « API prête sur http://localhost:3000 » apparaît.

## `/health/ready` renvoie 503 degraded

- **Symptôme** : `status: "degraded"` avec un ou plusieurs `checks` en `error`.
- **Cause** : la dépendance pointée (Postgres, Redis, Meilisearch ou MinIO) ne répond pas : stack Docker arrêtée, port occupé, ou mauvaises valeurs d'hôte.
- **Correction** : `docker compose up -d`, vérifiez `docker compose ps`, puis les variables `DATABASE_URL`, `REDIS_URL`, `MEILISEARCH_HOST`, `MINIO_ENDPOINT`.
- **Confirmation** : tous les `checks` passent à `ok`.

## Les migrations échouent ou divergent

- **Symptôme** : `drizzle-kit migrate` échoue, ou `generate` propose un SQL inattendu.
- **Cause** : snapshots `meta/` partiels par rapport au journal (voir [migrations](../donnees/migrations.md)).
- **Correction** : relisez le SQL généré à la main, lancez `npm run check:migrations`, essayez la migration sur une base jetable.
- **Confirmation** : `check:migrations` passe et les tests d'intégration démarrent sur la base migrée.

## Le web affiche des données simulées au lieu du backend

- **Symptôme** : les écrans fonctionnent sans backend réel, ou les appels `/api` ne touchent pas le backend.
- **Cause** : le front tourne en mode simulé lorsque `VITE_USE_MOCK` est différent de `false`.
- **Correction** : définissez `VITE_USE_MOCK=false` (racine du monorepo ou environnement du web), redémarrez Vite, vérifiez le proxy (`/api` vers `http://localhost:3000`).
- **Confirmation** : les requêtes réseau du navigateur arrivent sur le backend (logs Pino).

## Erreurs 401 sur les routes protégées

- **Symptôme** : `401 UNAUTHORIZED` avec un jeton pourtant récent.
- **Cause** : session révoquée ou expirée (Redis redémarré sans persistance, déconnexion, purge `session.cleanup`), ou jeton non transmis (`Authorization: Bearer`).
- **Correction** : reconnectez-vous pour obtenir une nouvelle session ; en local, vérifiez que Redis conserve ses données (`appendonly` dans le compose).
- **Confirmation** : `GET /api/auth/session` renvoie l'utilisateur courant.

## Les workers ne traitent pas les tâches

- **Symptôme** : les e-mails n'arrivent pas, le fanout ou l'indexation ne se produisent pas.
- **Cause** : workers non démarrés (processus backend différent de `src/index.ts`), Redis indisponible, ou queue bloquée (DLQ de modération pleine).
- **Correction** : vérifiez les logs au boot (démarrage de chaque worker), `GET /metrics` pour la profondeur des queues, l'état Redis.
- **Confirmation** : la profondeur des queues redescend et les effets (e-mail Mailpit, post dans le feed des followers) réapparaissent.

## Le build du site de documentation échoue sur un lien

- **Symptôme** : `npm run build` dans `docs-public/` s'arrête sur un lien cassé.
- **Cause** : `onBrokenLinks: 'throw'` dans `docusaurus.config.ts` refuse tout lien interne invalide.
- **Correction** : corrigez le lien ou la page cible, relancez le build.
- **Confirmation** : le build se termine et `docs-public/build/` est généré.
