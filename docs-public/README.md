# Documentation publique My Culture Match

Site Docusaurus 3 - source dans ce dossier `docs-public/`, autonome par rapport au backend et au web (aucune modification de `backend/` ni de `myculturematch-web/` requise).

## Configuration d'accès

- `baseUrl: '/docs/'` dans `docusaurus.config.ts` : en production, le site buildé est servi sous `/docs/` du même domaine que l'app web. Le bouton « Documentation » du header web utilise `VITE_DOCS_URL` (défaut `/docs/`).
- Script dev : `docusaurus start --port 3100 --no-open` (port 3100 pour éviter 3000 backend et 5173 web). URL dev : http://localhost:3100/docs/
- Les pages de doc vivent à la racine du site (`routeBasePath: '/'`), donc par exemple `/docs/intro` et `/docs/api/rest` en production, `http://localhost:3100/docs/intro` en dev.

## Lancer en local

Le serveur de développement du web (`npm run dev` a la racine, ou `npm run dev` dans `myculturematch-web/`) sert directement le build statique sous `http://localhost:5173/docs/` : aucun second serveur n'est necessaire. Si `build/` est absent, un script `predev` le genere automatiquement. Apres modification des sources de documentation, regenere avec :

```bash
npm run build --prefix docs-public
```

Le serveur autonome Docusaurus reste disponible pour travailler sur le site lui-meme :

```bash
cd docs-public
npm run start
```

Ouvre alors http://localhost:3100/docs/ dans le navigateur.

## Build de production

```bash
npm run build
npm run serve
```

Le build genere le dossier `build/` (statique), à servir sous `/docs/` derriere le domaine de l'app web.
