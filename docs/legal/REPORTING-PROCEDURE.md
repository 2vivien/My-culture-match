# Procédure de signalement — PROJET À VALIDER

> **Statut : proposition interne non approuvée.** Décrit la procédure cible ; seuls les mécanismes codés listés ci-dessous sont démontrés.

## Objectif

Donner aux équipes (plateforme et modérateurs de tribu) une procédure unique pour recevoir, qualifier et traiter les signalements.

## Mécanismes existants (CONFIRMÉ)

- **Cibles signalables** : utilisateur, publication, commentaire, message (plateforme) ; tribu, publication de tribu (premier niveau).
- **Points d'entrée** : menus d'actions des profils, conversations, publications, commentaires, messages ; espace de la tribu pour ses contenus.
- **File de tri** : signalements de tribu visibles par owner+modérateurs ; liste administrative des signalements avec actions codées (plateforme).
- **Auto-protection** : blocage (coupe immédiate) et masquage temporaire, côté membre.

## Procédure proposée (À VALIDER)

1. **Réception** : horodatage, catégorisation (règle invoquée), lien vers le contenu ; accusé de réception au signaleur (canal actuel : in-app).
2. **Qualification** : tribu d'abord si le contenu y est né ; plateforme en cas de gravité, de récidive ou de conflit d'intérêt local.
3. **Décision** : aucune action, avertissement, limitation de visibilité du contenu, limitation de fonctionnalités, suspension/suppression du compte — selon l'échelle à arrêter (V-10).
4. **Information** : notification au membre sanctionné (motif, voie de recours) ; retour au signaleur dans la mesure décidée (V-12).
5. **Traçabilité** : historique complet des actions ; protection contre les signalements abusifs de mauvaise foi.

## Délais

**Aucun délai n'est promis** tant que l'équipe n'a pas arrêté de niveaux de service tenables (V-12). Les files asynchrones techniques (scan, emails) existent, mais ne constituent pas un engagement de traitement humain.

## Références

Règles `/regles` §9–§11 ; CGU §8 ; `docs/legal/MODERATION-POLICY.md` ; code : `modules/safety/`, `modules/reports/`, `modules/tribes/tribes.routes.ts:258-292`, `modules/admin/admin.routes.ts:16-26`.
