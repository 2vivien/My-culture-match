# Application des règles et recours — PROJET À VALIDER

> **Statut : proposition interne non approuvée.** Les mécanismes codés sont distingués des procédures à arrêter.

## Objectif

Définir comment les décisions de modération sont appliquées et contestées, sur la plateforme comme dans les Tribus.

## État codé (CONFIRMÉ)

- **Plateforme** : actions administratives sur signalements (liste, action par signalement, ban/unban) ; historique des actions de modération ; **appels codés** (`createAppeal`, service d'administration des appels, transitions d'état).
- **Tribus** : sanctions hiérarchisées — modérateur → membres ; owner → modérateurs ; seule l'owner (ou l'auteur) peut lever une sanction ; l'owner ne peut être sanctionné par un modérateur.

## Schéma proposé (À VALIDER)

| Situation | Instance de recours proposée | Statut actuel |
|---|---|---|
| Sanction de tribu prononcée par un modérateur | Owner de la tribu (seul habilité à lever) | CONFIRMÉ (hiérarchie codée) |
| Sanction de tribu prononcée par l'owner | Plateforme (réexamen) | À CONFIRMER — canal à définir |
| Décision plateforme (contenu, compte) | Recours plateforme | Mécanisme codé ; **canal, pièces et délais À CONFIRMER (V-11)** |
| Signalement rejeté (signaleur) | Réexamen ou motivation | À CONFIRMER (V-12) |

## Principes directeurs proposés

1. **Motivation** : toute sanction est notifiée avec son motif et la voie de recours (à rendre effectif avant publication de la promesse).
2. **Non-aggravation** : contester de bonne foi ne doit jamais entraîner de mesure supplémentaire.
3. **Anti-contournement** : contourner une sanction (comptes multiples, intimidation des modérateurs) est elle-même une violation (Règles §8).
4. **Délais tenables** : seuls des délais que l'équipe peut effectivement tenir seront publiés.

## Compatibilité publique actuelle

Les Règles (`/regles` §11) décrivent ces voies sans promettre de délais ni de canal précis, avec marqueur `[À CONFIRMER…]` ; les CGU (§8) renvoient au même dispositif. Ce projet vise à fournir le contenu qui permettra de lever ces marqueurs.
