# FAQ — questions fréquentes

## MyCultureMatch, c'est quoi exactement ?

Un réseau social interculturel : profils culturellement renseignés, communautés appelées Tribus, messagerie privée, fonctionnalité de rencontre Love (18+, séparée du suivi social), découverte et carte de proximité optionnelle. Voir `01-PRODUCT-OVERVIEW.md`.

## Qui peut s'inscrire ?

Les personnes de 16 ans et plus (âge calculé depuis la date de naissance déclarée, contrôlé à l'inscription). Love est réservé aux 18 ans et plus, avec un contrôle côté serveur. La conformité légale de ces seuils par pays est en cours de validation.

## Que sont les Tribus ?

Des communautés créées par les membres autour d'une culture ou d'un centre d'intérêt, avec un administrateur (owner), des modérateurs nommés, des règles propres, des publications, événements et sondages. Voir `02-functional/05-TRIBES.md`.

## Follow et Love, quelle différence ?

Le suivi est social ; Love est la rencontre. Les deux sont indépendants : activer l'un ne crée jamais l'autre, un match Love n'ajoute aucun abonné, un suivi ne crée aucun match. Chacun a ses propres réglages de consentement.

## Mes messages sont-ils chiffrés de bout en bout ?

Non, ce n'est pas démontré et ce n'est pas revendiqué. Les messages sont stockés dans l'infrastructure de la plateforme et transmis en temps réel aux participants ; ils sont protégés par des contrôles d'accès (participants uniquement, blocage prioritaire) et des anti-spam.

## L'application utilise-t-elle l'intelligence artificielle sur mes conversations ?

Une mémoire relationnelle analyse les messages de certaines conversations (phases, thèmes, vecteurs) pour aider les participants à retrouver le fil. Par défaut, les calculs de vecteurs sont locaux ; un fournisseur externe n'intervient que s'il est configuré — son activation en production est en cours de confirmation. Voir Privacy §6.

## Ma position est-elle toujours partagée ?

Non. Le partage est volontaire, temporaire et réglable (précision, audience, expiration, mode fantôme). Sans signal frais pendant 5 minutes, la position est périmée. Une position approximative peut rester identifiable en contexte : ce n'est pas un anonymat absolu.

## Puis-je récupérer mes données ? Les supprimer ?

Oui, depuis Paramètres → Compte → Données : export JSON (avec des limites techniques documentées : plafond de 10 000 éléments par liste, messages envoyés uniquement) et suppression du compte (définitive, avec confirmation par email ; les fichiers sont supprimés de façon asynchrone, pas instantanément).

## Que se passe-t-il si je bloque quelqu'un ?

Le blocage coupe immédiatement tout contact : la personne perd l'accès à vos conversations et ne peut plus interagir avec vous, même via un autre réglage. Le blocage prime sur toutes les autorisations.

## Comment signaler un contenu ou un comportement ?

Depuis les menus d'actions des profils, conversations, publications, commentaires et messages, et depuis l'espace d'une Tribu pour ses contenus. Les modérateurs de la Tribu traitent en premier niveau, l'équipe plateforme peut intervenir. Les délais de traitement ne sont pas encore publiés (travaux en cours).

## Les documents publics sont-ils définitifs ?

Ce sont des brouillons avancés, structurés et fondés sur le code réel, mais les points juridiques non encore validés y sont explicitement marqués `[À CONFIRMER PAR L'ÉQUIPE]`. Ils ne doivent pas être lus comme des engagements juridiques approuvés tant que la validation n'est pas terminée.

## Comment contacter l'équipe ?

Aucune adresse de support n'est encore publiée dans l'application — c'est un manque identifié et documenté (registre des validations, V-01). L'aide in-app (`/aide`) et les réglages couvrent les questions courantes en attendant.
