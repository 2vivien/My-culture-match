# Profils utilisateurs et informations culturelles

## Objectif

Décrire ce qu'un profil MyCultureMatch contient, comment l'utilisateur le contrôle, et à quoi ces informations servent.

## Contenu d'un profil (CONFIRMÉ)

Le profil combine identité déclarée et informations culturelles volontairement renseignées :

- **Identité** : nom, pseudonyme, avatar, date de naissance (sert aux contrôles d'âge, non affichée telle quelle selon réglages), genre, situation.
- **Culture** : origines culturelles déclarées (« racines »), pays de résidence, langues, intention déclarée lors de l'onboarding ou dans le profil.
- **Présence sociale** : publications, tribus rejointes ou créées, événements, relations (suivis acceptés).
- **Réglages associés** : visibilité de chaque champ sensible (profil, pays, situation amoureuse, photos), de la découverte et des interactions (voir ci-dessous).

Principe constant : **rien n'est collecté au-delà de ce que la personne remplit** — les suggestions sont « uniquement » fondées sur ces déclarations (formulation déjà présente dans les documents publics), ce qui reste vrai pour l'onboarding comme pour le profil éditable.

## Visibilités et consentements (le cœur du système)

Huit réglages indépendants, appliqués **côté serveur** (l'interface n'est qu'un panneau de contrôle) — valeurs par défaut constatées dans les écrans et la matrice interne (`docs/CONSENT_TRUST_SAFETY.md:3-15`) :

| Réglage | Défaut constaté | Effet |
|---|---|---|
| Découverte | tout le monde | Qui peut trouver le membre dans suggestions/recherche |
| Demandes de suivi | tout le monde | Profil public : suivi immédiat ; privé : demande en attente |
| Likes Love | tout le monde | Qui peut aimer dans Love (en plus de l'activation mutuelle) |
| Contact (nouvelle conversation) | amis uniquement | Qui peut initier un premier message |
| Profil / pays / situation | tout le monde | Visibilité de ces champs |
| Photos | tout le monde (serveur) | Visibilité des photos — *le formulaire affiche un défaut plus restrictif avant chargement : divergence mineure relevée, à aligner* |

Niveaux possibles par réglage : personne, amis, amis d'amis, personnes à proximité, tout le monde. **Un blocage ou un réglage restrictif prime toujours** sur les autorisations des autres.

## Usages des données de profil

- **Suggestions** : communautés, personnes et contenus proposés à partir des informations culturelles fournies.
- **Éligibilité** : découverte (âge ≥ seuil, réglages), Love (18+, activations mutuelles).
- **Export** : le profil, les paramètres et les consentements figurent dans l'export JSON de l'utilisateur.

## Exemple concret

Mariam, 24 ans, déclare ses racines ivoiriennes, parle français et baoulé, et règle « Découverte : personnes à proximité », « Contact : amis uniquement », pays visible par tous. Un membre hors de sa zone ne la découvre pas ; un ami peut lui écrire ; un inconnu ne peut ni la suivre sans demande (si profil privé) ni initier de conversation — le serveur refuse, l'interface ne montre qu'un bouton grisé cohérent.

## Limites

- Les réglages protègent l'**accès** aux informations dans l'application ; ils ne peuvent ni empêcher une capture d'écran par un tiers, ni garantir l'anonymat d'une position approximative (voir `04-data-security/04-LOCATION-PRIVACY.md`).
- L'alignement du défaut « Photos » formulé par l'interface reste à corriger (divergence relevée, non bloquante).
