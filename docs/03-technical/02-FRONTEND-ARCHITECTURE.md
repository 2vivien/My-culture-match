# Architecture frontend

## Objectif

Expliquer comment le frontend web est construit et comment il communique avec le backend.

## Stack et conventions (CONFIRMÉ)

- **Vite 6 + React 19 + TypeScript + Tailwind CSS 4** ; alias `@` = racine du projet web (`myculturematch-web/`), pas `src/`.
- **Pas de react-router** : mini-routeur History API dans `src/lib/router.ts`, synchronisé bidirectionnellement avec les stores. Les URLs sont de vraies URLs (`/profil/:id`, `/community/:id`, `/post/:id`, `/confidentialite`, `/regles`…), y compris les pages publiques documentaires (segments autonomes jamais réécrits par la synchronisation).
- **État** : Zustand (`useAppStore`, `useUIStore` — ce dernier porte notamment `docsSection`) ; **données serveur** via React Query dans `src/hooks/use*.ts`, au-dessus de `src/services/*.ts` (un fichier par domaine, base `api.ts`, jeton dans `auth.token.ts`).
- **Temps réel** : `socket.io-client` pour messages/présence ; les événements invalident les requêtes, REST reste la source de vérité.
- **Pages** : `src/pages/` (About, Admin, Auth, Docs, Follows, LoveRequests, Manage*, Notifications, Onboarding, Search, Settings, ShareLink) + vues métier composées dans `App.tsx` (fil, Love, carte, profil, tribus…).
- **Documents publics** : sources Markdown dans `src/content/legal/`, rendues par `react-markdown` via `components/docs/MarkdownLegal.tsx` (aucun `dangerouslySetInnerHTML` ; liens internes documentaires interceptés en navigation SPA). Textes sélectionnables et copiables — aucun `select-none` sur les contenus textuels (exigence projet).

## Mode mock et configuration

- `VITE_USE_MOCK ≠ false` : le frontend tourne sur des données simulées sans backend — utile en développement, **ne prouve rien** du comportement réel.
- Variables publiques préfixées `VITE_` uniquement (`envPrefix` dans `vite.config.ts`) ; les clés IA restent côté backend.
- Proxy dev : `/api` et `/health` vers le backend local.

## Limites

- 10 erreurs TypeScript **préexistantes** subsistent (`tsc --noEmit` non vert) dans des modules hors documentation (chat, création de publication, carte, profil, bouton générique, notifications) — voir `06-operations/02-TESTING-AND-QUALITY.md`. Le build de production passe néanmoins.
- Le bundle monolithique dépasse les seuils d'alerte de taille (avertissement Vite) : pas de code-splitting fin constaté.
