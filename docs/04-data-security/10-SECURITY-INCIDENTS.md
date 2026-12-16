# Incidents de sécurité

## Objectif

Décrire honnêtement l'état de préparation aux incidents : ce qui existe dans le code et l'outillage, ce qui n'est pas formalisé, et ce qu'il reste à construire avant une exploitation sérieuse.

## Ce qui existe (CONFIRMÉ)

- **Détection technique** : surveillance d'erreurs (Sentry intégré au code), journaux applicatifs, journalisation des actions administratives (liste et actions sur les signalements journalisées), métriques Prometheus/Better Stack mentionnées dans l'architecture.
- **Réponse technique immédiate** : révocation de sessions (individuelle ou globale), blocage de comptes, actions de modération (suppression/limitation de contenus), retraits de liens de partage révocables.
- **Files de retry** : les traitements asynchrones critiques (nettoyage médias, emails, modération avec DLQ) journalisent leurs échecs et prévoient des réessais — utile en incident pour ne pas perdre silencieusement des tâches.

## Ce qui n'est pas établi (NON VÉRIFIÉ)

- **Procédure d'incident formalisée** : aucun runbook d'incident, aucune astreinte, aucun délai de notification aux autorités/utilisateurs n'a été retrouvé dans le dépôt.
- **Plan de réponse aux violations de données** : les obligations de notification (autorités, personnes concernées) dépendent des pays et du statut du responsable — **à établir juridiquement** (V-01/V-06), pas à inventer ici.
- **Exercices / tests de restauration** : non documentés (sauvegardes V-19).

## Recommandation (proposition, dossier 06)

Formaliser avant tout lancement public : rôles d'astreinte, critères de qualification d'incident, arbre de décision (contenir → éradiquer → rétablir → notifier), gabarits de communication utilisateurs/autorités, registre d'incidents. Tant que ce n'est pas fait, aucun document public ne doit promettre de délais de réponse.

## Références

`docs/SECURITY_AUDIT_CHECKLIST.md` (checklist interne existante), `docs/06-operations/04-INCIDENT-RESPONSE.md`, registre des validations V-05/V-19.
