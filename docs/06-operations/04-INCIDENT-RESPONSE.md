# Réponse aux incidents

## Objectif

État honnête de la préparation aux incidents — et le plan minimal à formaliser avant exposition publique.

## Capacités techniques existantes (CONFIRMÉ)

- Révocation de sessions (individuelle ou globale) et actions de modération immédiates (contenus, comptes) ;
- Files avec réessais et DLQ pour les traitements critiques (médias, modération, nettoyage de suppression) ;
- Journalisation des actions sensibles et des erreurs ;
- Liens de partage révocables.

## Manques (NON VÉRIFIÉ — à construire)

- **Runbook d'incident** : aucun document de procédure d'astreinte, de qualification ou de communication n'a été retrouvé.
- **Notification de violation** : les obligations (autorités, utilisateurs affectés) dépendent des pays et du responsable identifié — **à établir juridiquement** (V-01, V-06) ; aucun délai ne doit être promis publiquement d'ici là.
- **Exercices** : aucun test de restauration/sauvegarde documenté (V-19).

## Plan minimal proposé

1. Désigner un responsable d'incident et un suppléant ; canal d'alerte unique.
2. Classer les incidents (sécurité, disponibilité, données, modération de crise) avec des seuils de bascule.
3. Fiches réflexes par scénario : compromission de compte, fuite de données, file bloquée (DLQ modération/nettoyage), prestataire email en panne, contenu illicite viral.
4. Gabarits de communication (utilisateurs, autorités le cas échéant) validés juridiquement.
5. Registre d'incidents post-mortem, revu en équipe.

Tant que ce plan n'est pas en place, la documentation publique ne doit contenir **aucun engagement de délai de réponse** — c'est l'état actuel, assumé dans les trois documents.
