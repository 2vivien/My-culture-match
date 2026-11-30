# Audit du frontend web — 30 novembre 2026

> Périmètre : `myculturematch-web/` sur `main` (`c851449`). 295 fichiers TypeScript, ~23 400 lignes.
> Méthode : lecture du code, build de production, recherche systématique de motifs (sécurité, accessibilité, code mort), croisement des appels du front avec les routes du backend, et rendu réel dans Chromium à 375 px de large (API simulée par `e2e/support/fakeFriendApi.ts`, Docker indisponible sur le poste).
> Limites : aucun test avec un vrai backend, aucun lecteur d'écran, aucune mesure Lighthouse.

## 1. Synthèse

| Axe | Note | En une phrase |
|---|---|---|
| Sécurité | 🟢 Bon | Pas de `dangerouslySetInnerHTML`, marqueurs de carte construits par `textContent`, jeton en mémoire + cookie HttpOnly, aucune clé d'API dans le bundle. Seul point : des données sensibles d'onboarding persistées dans `localStorage`. |
| Performance | 🔴 Faible | Un seul fichier JS de **3,85 Mo (913 Ko gzip)**, aucun découpage du code ; 711 Ko de JSON d'ethnies embarqués ; 1 image sur 44 en chargement différé. |
| Architecture | 🟡 Moyenne | Couche services + React Query + Zustand cohérente, mais 13 composants appellent l'API en direct, deux composants « minifiés » illisibles (29 Ko sur 90 lignes), ~1 800 lignes de code mort. |
| Qualité / outillage | 🔴 Faible | TypeScript **sans `strict`** (6 832 erreurs en mode strict), **aucun ESLint**, aucun test unitaire côté web, 5 specs E2E. |
| Accessibilité | 🟡 Moyenne | Composant `Dialog` accessible, mais ~14 modales sur 22 sans rôle ni piège de focus, 19 `<img>` sans `alt`, `lang="en"` sur une interface surtout française. |
| Langue / contenu | 🔴 Faible | Aucun système de traduction ; anglais et français mélangés sur un même écran ; fautes (« Aucune post publiée »). |
| Responsive | 🟡 Moyen | Aucun débordement horizontal à 375 px sur 7 pages, mais des chevauchements sur la carte, le profil et Love. |
| Dépendances | 🟡 Moyenne | Paquets inutiles hérités d'AI Studio (`@google/genai`, `express`, `dotenv`, `tsx`), deux bibliothèques d'animation et deux d'icônes. |

## 2. Constats détaillés

### 2.1 Performance

| # | Gravité | Constat | Preuve |
|---|---|---|---|
| P1 | 🔴 | **Bundle unique de 3,85 Mo** (913 Ko gzip) : tout le site (carte MapLibre, graphiques admin, chat, Love, données) est téléchargé et analysé avant le premier affichage. Aucun `React.lazy` ni `import()`. | `vite build` → `dist/assets/index-*.js 3 847 kB` |
| P2 | 🔴 | `query-ethnic.json` (711 Ko) importé statiquement dans `src/lib/ethnic.ts` : chargé par tous les visiteurs alors qu'il ne sert qu'à l'onboarding et à l'édition de profil. | `import … from '@/query-ethnic.json'` |
| P3 | 🟠 | Données lourdes au démarrage : `iso-639-3` (~7 900 langues) et `react-country-state-city` sont aussi dans le chunk principal. | `src/lib/languages.ts`, services géo |
| P4 | 🟠 | `maplibre-gl` (~800 Ko) et `recharts` (admin) chargés même pour qui n'ouvre jamais la carte ni l'admin. | `PeopleNearbyMapV2.tsx`, `AdminCharts.tsx` |
| P5 | 🟡 | 1 seule image sur 44 avec `loading="lazy"` ; aucune dimension réservée → décalages de mise en page. | recherche `<img` |
| P6 | 🟡 | Aucun `React.memo` ; listes (feed, commentaires, messages) non virtualisées. | 0 occurrence |
| P7 | 🟡 | `framer-motion` utilisé dans 59 fichiers pour des animations simples, plus `motion` installé en double. | `package.json` |

**Cible** : chunk initial < 300 Ko gzip. Découper par onglet (`React.lazy` sur Maps, Love, Admin, Chat, Onboarding, Settings), charger les JSON à la demande (`import()`), `manualChunks` pour `maplibre-gl` et `recharts`.

### 2.2 Sécurité et vie privée

| # | Gravité | Constat | Preuve |
|---|---|---|---|
| S1 | 🟠 | **Données sensibles dans `localStorage`** : le store `app-store` est persisté en entier (pas de `partialize`), y compris `profileDetails` de l'onboarding (ethnie, date de naissance, genre, origines). Effacé à la déconnexion, mais il reste si la personne abandonne l'inscription ou sur un poste partagé. | `src/stores/useAppStore.ts:61-108`, `src/lib/onboarding.schemas.ts` |
| S2 | 🟡 | `isAuthenticated` et `currentUser` persistés : l'interface s'affiche « connectée » avant la vérification de session, puis bascule. | `useAppStore.ts` |
| S3 | 🟢 | Pas de `dangerouslySetInnerHTML`, `innerHTML`, `eval` ; marqueurs MapLibre construits avec `createElement` + `textContent` ; pas de `target="_blank"` sans `rel`. | recherche |
| S4 | 🟢 | Seules des variables `VITE_*` publiques sont exposées (`envPrefix: ['VITE_']`) ; la clé Gemini n'est plus dans le bundle. `src/vite-env.d.ts` déclare encore `GEMINI_API_KEY` (résidu). | `vite.config.ts`, `vite-env.d.ts:30` |
| S5 | 🟡 | Fichier d'échange Vim **versionné** : `src/components/layout/.Header.tsx.swp`. | `git ls-files` |

**Correction S1** : `persist(…, { partialize: (s) => ({ theme: s.theme, locale: s.locale, feedSort: s.feedSort }) })` et garder `profileDetails` en mémoire (ou `sessionStorage` effacé à la fin de l'onboarding).

### 2.3 Architecture et code mort

| # | Gravité | Constat | Preuve |
|---|---|---|---|
| A1 | 🔴 | **Le panneau des stories n'est plus affiché nulle part** depuis le 26/11 (`549b931`, refonte du panneau de droite) : `StoriesPanel`, `StoryPlaceDialog` et `useStories` ne sont plus importés. On ne peut plus publier de story ; elles ne sont visibles que sur la carte. Le statut de #144 (F08) est donc surestimé. | `git log -S "<StoriesPanel"` |
| A2 | 🟠 | **~1 800 lignes orphelines** (jamais importées) : `ConnexionPage`, `StoriesPanel`, `LoveCard`, `LoveHeader`, `LoveDetailModal`, `CreatePostBox`, `CreatePostDialog`, `MessagesPanel`, `CulturalProfileColumn`, `ExploreConnectionsTab`, `ExploreImagesTab`, `ExploreLightbox`, `StatsHeader`, `SidebarMiniNav`, `AboutTab`, `PhotosTab`, `VideosTab`, `FiltersButton`, `FiltersModal`, `CultureCard`, `lib/compatibility/compatibilityEngine.ts`, `lib/constants.ts`, `hooks/useLove.ts`, `hooks/useUpload.ts`. | recherche d'imports |
| A3 | 🟠 | **Code « minifié » à la main** : `PeopleNearbyMapV2.tsx` fait 29 Ko sur ~90 lignes (18 lignes de plus de 400 caractères), `LoveColumn.tsx` 17 Ko, `RelationshipTimeline.tsx` 14 Ko. Impossible à relire, à commenter en revue ou à tester par morceaux. | `wc -c` |
| A4 | 🟡 | 13 composants appellent l'API directement (`api.get` dans un `useEffect`) au lieu de passer par un service + hook React Query : pas de cache partagé, pas de gestion d'erreur commune. | `PeopleNearbyMapV2`, `LocationAudienceSection`, `PrivacySection`, `TrustSafetySection`, `PlaceReportButton`… |
| A5 | 🟡 | Deux montages pour les tribus côté backend (`/api/tribes` et `/api/tribu`) et deux services front (`tribuService`, `createTribeService`, `postService.getTribes`) : duplication. | `app.ts`, `services/` |
| A6 | 🟡 | `vite.config.ts` garde des réglages AI Studio (`DISABLE_HMR`) ; `metadata.json`, `thunderbird.svg` à la racine du projet web. | racine |

### 2.4 Qualité et outillage

| # | Gravité | Constat |
|---|---|---|
| Q1 | 🔴 | `tsconfig.json` **sans `strict`** : `null`/`undefined` non vérifiés, `any` implicites. `tsc --strict` → **6 832 erreurs**. |
| Q2 | 🔴 | **Aucun ESLint** sur le web (le script `lint` n'est qu'un `tsc --noEmit`) : pas de règles hooks (`react-hooks/exhaustive-deps`), pas d'a11y (`jsx-a11y`). |
| Q3 | 🟠 | Aucun runner de tests unitaires web : la logique pure est testée depuis `backend/tests/unit/web` (contournement). Aucun test de composant. |
| Q4 | 🟡 | 637 couleurs hexadécimales écrites en dur, dont **300 × `#e77259`** alors que `--color-primary` existe : changer la couleur de marque oblige à toucher 300 lignes. |
| Q5 | 🟡 | 20 `any`, 1 `@ts-expect-error` (Google Identity Services). |

### 2.5 Accessibilité

| # | Gravité | Constat |
|---|---|---|
| X1 | 🟠 | 22 modales (`fixed inset-0`), dont seulement 8 utilisent `Dialog` (rôle, piège de focus, Échap). Les autres (admin, partage, création…) ne sont ni annoncées ni contenues au clavier. |
| X2 | 🟠 | 19 `<img>` sans `alt`. |
| X3 | 🟡 | 11 éléments `div`/`span`/`li` cliquables (dont `MessageItem.tsx:20`) sans rôle ni gestion clavier. |
| X4 | 🟡 | ~7 boutons icône sans `aria-label`. |
| X5 | 🟡 | `index.html` déclare `lang="en"` alors que l'interface est majoritairement française : mauvaise prononciation par les lecteurs d'écran. |
| X6 | 🟡 | 68 `outline-none` pour 42 styles de focus visibles : certains champs perdent l'indicateur de focus. |

### 2.6 Langue et contenu

| # | Gravité | Constat |
|---|---|---|
| L1 | 🔴 | **Aucun système de traduction** (pas de `i18n`, pas de fichiers de textes) alors que le store a un `locale`. |
| L2 | 🟠 | Anglais et français mélangés **sur un même écran** : « Best » à côté de « Toutes les thématiques », « No posts yet. », onglets Paramètres en anglais (« Account », « Trust & Safety ») mais barre latérale en français (« Paramètres »), « Edit Profile » / « Share Profile » au-dessus de « Aucune post publiée ». |
| L3 | 🟡 | Fautes : « Aucune post publiée », « Aucune post enregistrée » (post est masculin). `PostsTab.tsx:23`, `SavesTab.tsx:45`. |

### 2.7 Responsive (rendu réel à 375 × 812)

Aucun débordement horizontal ni erreur JavaScript sur `/`, `/friends`, `/maps`, `/love`, `/settings`, `/explore`, `/profil`. Défauts visibles :

| # | Écran | Défaut |
|---|---|---|
| R1 | Maps | Titre tronqué (« Découvre les p… ») ; bandeau d'erreur rouge masqué derrière la carte d'état vide ; les deux pastilles du bas se chevauchent (« 0 personne à proximité » sur « …partagée avec 0 personne »). |
| R2 | Profil | Le badge pays affiche le **texte** « Franc » tronqué sur l'avatar au lieu d'un drapeau. |
| R3 | Love | L'en-tête déborde à droite (compteur « 20/20 recherches » coupé, élément rogné au bord). |
| R4 | Paramètres | Les lignes « Email address / Gender / Location » mettent le chevron sous le libellé, sans valeur affichée. |

*(Données simulées : l'origine exacte du bandeau rouge sur la carte est à confirmer avec le vrai backend.)*

### 2.8 Contrat avec le backend

Contrôle manuel par domaine : chaque appel du front correspond à une route existante (y compris le nouveau module `follows`). Routes backend **sans écran** : voir les issues #137–#159 (2FA dans les réglages, sanctions et signalements de tribu, épinglage, validation admin des lieux, signalement d'une personne et appels, karma, traduction, export et suppression de compte — ce dernier traité par la PR #161).

### 2.9 Dépendances

| Paquet | Problème | Action |
|---|---|---|
| `@google/genai` | Jamais importé | Retirer |
| `express`, `@types/express`, `dotenv`, `tsx` | Serveur AI Studio absent du projet | Retirer |
| `motion` + `framer-motion` | Doublon | Garder un seul |
| `@tabler/icons-react` + `lucide-react` | Deux jeux d'icônes (8 imports Tabler) | Migrer vers Lucide |
| `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `@types/supercluster` | En `dependencies` au lieu de `devDependencies` | Déplacer |

## 3. Plan de correction proposé

| Lot | Contenu | Effort |
|---|---|---|
| **1 — Rapide (1 j)** | Remettre `StoriesPanel` (A1) ; supprimer le `.swp` (S5) ; `partialize` du store (S1) ; `lang="fr"` (X5) ; fautes (L3) ; dépendances inutiles (2.9) | S |
| **2 — Performance (2–3 j)** | `React.lazy` par onglet, JSON chargés à la demande, `manualChunks` carte et graphiques, `loading="lazy"` + dimensions sur les images (P1–P5). Objectif : < 300 Ko gzip au premier chargement | M |
| **3 — Outillage (2 j)** | ESLint (`react-hooks`, `jsx-a11y`) en CI ; Vitest + Testing Library côté web ; activer `strict` progressivement (`strictNullChecks` d'abord, fichier par fichier) | M |
| **4 — Lisibilité (3 j)** | Reformater et découper `PeopleNearbyMapV2`, `LoveColumn`, `RelationshipTimeline` ; déplacer les 13 appels directs vers services + hooks ; supprimer le code mort (A2–A4) | M |
| **5 — Accessibilité (2 j)** | Toutes les modales sur `Dialog` ; `alt` ; boutons icône ; focus visible (X1–X6) | M |
| **6 — Langue (3–5 j)** | Choisir une langue par défaut, extraire les textes dans un dictionnaire (`i18next` ou équivalent léger), corriger le mélange FR/EN (L1–L2) | L |
| **7 — Responsive (1 j)** | Corriger R1–R4 et ajouter des captures mobiles en E2E | S |
| **8 — Design tokens (1 j)** | Remplacer les couleurs en dur par les variables Tailwind (Q4) | S |
