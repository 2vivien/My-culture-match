# Actions composites CI

Primitives réutilisables par les workflows de `.github/workflows/`. Objectif : une seule source pour l'installation Node et pour la stack de services de test.

## `setup-node-deps`

Installe Node, restaure le cache npm et exécute `npm ci` pour un sous-projet.

| Input | Requis | Défaut | Rôle |
|---|---|---|---|
| `working-directory` | oui | — | `backend` ou `myculturematch-web` |
| `lockfile` | non | `<working-directory>/package-lock.json` | chemin du lockfile pour la clé de cache |
| `node-version` | non | `22` | surcharge possible (ex. repli sur `20`) |

```yaml
- uses: ./.github/actions/setup-node-deps
  with:
    working-directory: backend
    lockfile: backend/package-lock.json
```

> ⚠️ `actions/checkout@v4` doit précéder cet appel au niveau du **job** : GitHub résout le chemin d'une action locale avant d'exécuter ses steps.

## `start-services`

Démarre la stack de test puis expose ses variables d'environnement.

1. `docker compose -f backend/docker-compose.ci.yml up -d --wait` (postgres, redis, meilisearch, s3mock)
2. `cat backend/.env.ci >> $GITHUB_ENV`

```yaml
- uses: ./.github/actions/start-services
```

Sans input : lancé depuis la racine du dépôt. Toute nouvelle variable de test se déclare dans `backend/.env.ci`, jamais dans un workflow.

## Ajouter un service de test

1. Ajouter le service + son `healthcheck` dans `backend/docker-compose.ci.yml`.
2. Ajouter les variables associées dans `backend/.env.ci`.
3. Rien d'autre : les jobs qui appellent `start-services` en héritent.

## Tests locaux

La validation réelle se fait sur la CI (pousser la branche). `act` est optionnel et ne reproduit pas fidèlement les services Docker de GitHub Actions.
