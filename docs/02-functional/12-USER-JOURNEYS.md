# Parcours utilisateurs de bout en bout

## Objectif

Raconter les parcours complets qui traversent plusieurs modules, pour vérifier la cohérence du produit vécu — pas seulement module par module.

## Parcours 1 — Découverte culturelle et première Tribu

1. **Visiteur** : il parcourt l'accueil public, la recherche et les pages documentaires sans compte ; il peut ouvrir un lien `/partage/:token` partagé par un ami.
2. **Inscription** : email + code (ou Google/Apple), onboarding culturel (≥ 16 ans vérifié), réglages par défaut appliqués.
3. **Découverte** : l'Exploration lui propose des Tribus et des personnes selon ses informations déclarées et ses réglages de découverte.
4. **Première Tribu** : il rejoint une tribu ouverte ou demande à y adhérer ; il publie, commente, participe à un événement.
5. **Relation** : il suit un membre dont le profil est public (suivi immédiat) et entame une conversation si les réglages de contact l'autorisent.

## Parcours 2 — Rencontre via Love

1. Membre de 18 ans et plus : activation explicite de Love, profil Love et préférences renseignés.
2. Réception de propositions (uniquement de personnes ayant activé Love et respectant les réglages), acceptation ou refus séparés.
3. Match mutuel → conversation dédiée créée. Aucun suivi n'est créé automatiquement.
4. À tout moment, le blocage coupe la conversation et toute nouvelle proposition de cette personne.

## Parcours 3 — Animer une communauté

1. Un membre crée une Tribu (owner), définit ses règles, promeut des modérateurs (candidatures possibles).
2. Les modérateurs épinglent, traitent les signalements ouverts de la tribu et sanctionnent les membres selon la hiérarchie codée.
3. Un membre sanctionné conteste auprès de l'owner (seul habilité à lever la sanction d'autrui) ; la plateforme reste saisissable par signalement.
4. Si l'owner supprime son compte, la propriété est transférée automatiquement (modérateur le plus ancien, sinon membre le plus ancien).

## Parcours 4 — Vie privée et départ

1. Le membre resserre ses visibilités (découverte, contact, photos, position) — effet immédiat côté serveur.
2. Il active temporairement le partage de position pour un événement, puis revient en mode fantôme.
3. Il exporte ses données (JSON plafonné, messages envoyés uniquement) puis supprime son compte avec confirmation par code : sessions révoquées, données effacées en base, index et clés purgés au mieux, fichiers supprimés en asynchrone.

## Parcours 5 — Incident et recours (état réel)

1. Un contenu est signalé depuis son menu d'actions ; un modérateur de tribu ou l'équipe plateforme l'examine (liste admin des signalements codée).
2. Action possible : suppression/limitation du contenu, avertissement, limitation de fonctionnalités, suspension/suppression du compte (échelle **à arrêter** — marqueurs des Règles §10).
3. Recours : mécanisme codé côté plateforme ; pour une décision de tribu, l'owner est l'instance de révision. **Canaux et délais publics : à confirmer** (V-11).

## Enseignements transverses

- Chaque parcours rencontre le **consentement** comme point de passage obligé (découverte, suivi, Love, contact, localisation) : c'est la signature fonctionnelle du produit.
- Les effets **asynchrones** (fanout, index, médias, emails, mémoire) sont la principale source de délais perceptibles — à ne jamais déguiser en instantanéité garantie.
