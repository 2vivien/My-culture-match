# Guide visiteur My Culture Match (site public)

Ce dossier contient le **guide destiné aux visiteurs et utilisateurs** de My Culture Match (le site servi sous `/docs/`), rédigé en langage simple : bienvenue, tribus, fil, Love, messagerie, sécurité, aide, **Nos algorithmes** (classement du fil, recommandations, rencontres, recherche, proximité, notifications, modération) et **Ressources** (à propos, publicité, plateforme développeurs, Pro BETA, blog, carrières, presse, Best of, règles, confidentialité). Aucune documentation développeur n'est publiée ici (pas d'architecture interne, pas de variables d'environnement, pas de commandes terminal) ; les pages Ressources disent franchement ce qui n'existe pas encore à ce jour (publicité, offre Pro payante, espace développeurs public, offres d'emploi).

## Accès

- Production : servi sous `/docs/` du même domaine que l'app web (`baseUrl: '/docs/'` dans `docusaurus.config.ts`). Le bouton « Documentation » du header web pointe dessus via `VITE_DOCS_URL` (défaut `/docs/`).
- Développement : `http://localhost:3100/docs/` (port 3100, script `docusaurus start --port 3100 --no-open`).

## Builder et servir

```bash
cd docs-public
npm install
npm run build      # genere le dossier build/ (statique)
npm run start      # apercu dev sur http://localhost:3100/docs/
```

Le dossier `build/` est ensuite servi sous `/docs/` derriere le domaine de l'application web.
