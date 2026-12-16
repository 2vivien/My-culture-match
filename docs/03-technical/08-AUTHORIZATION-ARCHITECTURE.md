# Architecture d'autorisation

## Objectif

Expliquer qui peut faire quoi : authentification, rôles, consentements et enforcement — les couches qui protègent les données et les interactions.

## Authentification (CONFIRMÉ)

- **Mécanismes** : OTP par email (code temporaire), OAuth Google/Apple ; sessions Redis avec JWT `jose`. Pas de Better Auth malgré d'anciennes notes.
- **Gardes** : `requireAuth` sur les routes membres, `requireAdmin` (rôle administrateur) sur l'administration ; côté frontend, la garde ramène un visiteur ciblant une page membre vers l'accueil (modale de connexion), tout en laissant ouverts le fil public, la recherche, les profils consultables et la documentation publique.
- **Révocation** : par session ou toutes les sessions d'un compte (`revokeAllUserSessions`) — utilisée notamment à la suppression de compte et par l'administration.

## Autorisation par consentement (le cœur du produit)

Les réglages de visibilité ne sont pas cosmétiques : ils sont **appliqués par le serveur** dans la découverte, les demandes de suivi, les likes Love, l'initiation de conversation et la sérialisation des champs publics (`CONSENT_TRUST_SAFETY.md:36` : « The settings UI is only a control surface; it is not the security boundary »).

- Matrice par réglage (découverte, demandes de suivi, likes Love, contact, profil, photos, pays, situation) avec niveaux personne / amis / amis d'amis / proximité / tout le monde.
- **Blocage prioritaire** : il annule toute autorisation et révoque l'accès aux conversations.
- **Éligibilités** : âge (16 général / 18 Love), activations mutuelles Love, participation vérifiée pour la mémoire relationnelle (`NOT_A_PARTICIPANT`).

## Rôles et hiérarchies

| Contexte | Rôles | Pouvoirs clés |
|---|---|---|
| Plateforme | Membre, Administrateur (admin) | Administration : liste d'actions sur signalements, ban/unban codés (`admin.routes.ts`) |
| Tribu | Owner, Modérateur, Membre | Règles CRUD (owner), promotion (owner), sanctions hiérarchisées, visibilité des signalements (modérateur+) |
| Conversation | Participants | Lecture/écriture limitées aux participants ; mémoire réservée aux participants |

## Limites

- L'autorisation repose sur la **date de naissance déclarée** pour les seuils d'âge : aucune vérification d'identité documentaire n'a été établie.
- Les mécanismes sont codés ; leur configuration en production (clés OAuth, secrets) reste à confirmer (V-16).
- La documentation publique décrit les effets (Privacy §10, Règles §4) sans exposer l'implémentation — alignement vérifié en P4.
