# Vue d'ensemble fonctionnelle

## Objectif

Cartographier les modules fonctionnels réellement présents dans le dépôt et leurs interactions, avant le détail fiche par fiche.

## Cartographie (CONFIRMÉ par le code)

| Domaine | Fiches | Modules backend | Surfaces web |
|---|---|---|---|
| Accès et identité | `02-ACCOUNT-AND-AUTHENTICATION` | `auth`, `onboarding`, `users`, `settings` | `AuthPage`, `OnboardingPage`, modale d'authentification |
| Profils culturels | `03-USER-PROFILES` | `users`, `consent`, `settings` | Profil, édition, panneau latéral |
| Interactions sociales | `04-SOCIAL-INTERACTIONS` | `posts`, `feed`, `follows`, `stories`, `events`, `culture-cards` | Fil d'accueil, page profil, détail de publication |
| Tribus | `05-TRIBES` | `tribes` | Exploration, détail de tribu, gestion (owner/modérateurs) |
| Messagerie | `06-MESSAGING` | `messages`, `temporal-messages`, `relationship-memory` | Popup de chat, conversations Love/Friends |
| Love | `07-LOVE-FEATURE` | `love`, `consent` | Colonne Love, demandes Love |
| Découverte | `08-DISCOVERY` | `explore`, `search`, `recommendation`, `culture-engine` | Explore, recherche, suggestions |
| Localisation | `09-LOCATION-FEATURES` | `location`, `geo`, `places` | Carte « personnes à proximité » |
| IA et personnalisation | `10-AI-FEATURES` | `culture-engine`, `relationship-memory`, `ai-assist` (service front) | Suggestions, mémoire relationnelle affichée |
| Notifications | `11-NOTIFICATIONS` | `notifications` | Badge, page Notifications |
| Gouvernance | `13-BUSINESS-RULES` | `safety`, `reports`, `moderation`, `admin`, `audit` | Signalements, blocage, administration |

## Principes transverses

1. **Consentement server-side** : les réglages de visibilité ne sont pas un affichage — le serveur les applique (découverte, demandes de suivi, likes Love, initiation de conversation, sérialisation des champs publics). Le blocage prime sur tout.
2. **Séparation des plans** : suivi social ≠ Love ; conversations Love ≠ relations de suivi.
3. **Asynchronie massive** : fanout de fil, indexation de recherche, traitement médias, modération, emails et batch culturel passent par des files BullMQ — les effets visibles peuvent être différés.
4. **Droits dans l'application** : export JSON et suppression de compte intégrés aux paramètres (limites documentées en `04-data-security/07`).

## Limites

La présence d'un module ne prouve ni son activation en production ni l'absence de défauts : 10 erreurs TypeScript préexistantes subsistent dans le frontend (voir `06-operations/02-TESTING-AND-QUALITY.md`), et plusieurs périmètres (modération automatisée, prestataires externes) restent partiellement confirmés.
