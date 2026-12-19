# Guide visiteur My Culture Match (site public)

Ce dossier contient le **guide destiné aux visiteurs et utilisateurs** de My Culture Match (le site servi sous `/docs/`), rédigé en langage simple : bienvenue, communautés, fil, Love, messagerie, sécurité, aide, **Nos algorithmes** approfondis (une page par algorithme réel, principes mathématiques expliqués simplement, sans pondérations ni seuils internes : fil Abonnements, classement du fil, vecteurs culturels, recommandations Explorer, suggestions de personnes, fonctionnement détaillé de Love, réglages Love, recherche, personnes à proximité, notifications, modération automatique, stories), **La communauté en profondeur** (rôles créateur/modérateurs/membres, créer et gérer sa communauté, règles et sanctions, signaler et contester pas à pas, qualité et sécurité) et **Ressources** (à propos, publicité, plateforme développeurs, Pro BETA, blog, carrières, presse, Best of, règles, confidentialité). Les pages Ressources disent franchement ce qui n'existe pas encore à ce jour (publicité, offre Pro payante, espace développeurs public, offres d'emploi). Aucune documentation développeur n'est publiée ici (pas d'architecture interne, pas de variables d'environnement, pas de commandes terminal).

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
