# Durées de conservation

## Objectif

Consolider les durées réellement codées, distinguer celles liées à la vie du compte, et lister ce qui reste à définir avant publication.

## Durées codées (CONFIRMÉ)

| Donnée | Durée codée | Mécanisme |
|---|---|---|
| Session de connexion | 7 jours | Expiration de session |
| Codes de vérification email | 5 minutes | Code temporaire à usage unique |
| Présence en ligne | 2 minutes sans activité | Clés Redis expirantes |
| Position partagée | Périmée après 5 min sans signal (+ expiration réglée par l'utilisateur) | Fraîcheur de position |
| Messages temporels | Durée de vie du message | Suppression à expiration |
| Clés temporaires (cache, quotas Love, etc.) | TTL Redis courts | Expiration naturelle |

## Durées liées au compte

- **Contenus, messages, médias, profil, relations, données Love, mémoire relationnelle** : conservés tant que le compte existe.
- **À la suppression du compte** : effacement en base (cascades), purge « au mieux » de l'index de recherche et des clés Redis, nettoyage des fichiers médias en file asynchrone avec réessais — donc **pas instantané pour tous les supports**. Les références de modération sont conservées sous forme anonymisée/détachée (sécurité, voir Privacy §9).
- **Export** : instantané pour les catégories et plafonds documentés (10 000/liste) ; l'export n'est pas une copie de sauvegarde à long terme — c'est le fichier de l'utilisateur.

## Non établi (marqueurs conservés)

- **Sauvegardes** : ni durée, ni fenêtre de purge après suppression, ni procédure de restauration documentées dans le dépôt limpide → décision V-05/V-19. Tant que ce n'est pas tranché, aucun document public ne doit promettre une disparition des sauvegardes dans un délai donné.
- **Comptes inactifs, brouillons, journaux techniques** : pas de politique de purge automatique démontrée.
- **Données analytiques** : inventaire interne (`docs/ANALYTICS_EVENTS.md`), conservation et activation à confirmer.

## Règle de conduite

Toute nouvelle donnée collectée doit recevoir une durée (ou une règle de fin de vie) **avant** sa mise en production, inscrite ici et dans la Privacy Policy. À défaut, le marqueur reste et la donnée ne devrait pas être collectée.
