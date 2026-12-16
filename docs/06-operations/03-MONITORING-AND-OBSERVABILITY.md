# Supervision et observabilité

## Objectif

Distinguer l'instrumentation présente dans le code des pratiques de supervision effectivement opérées.

## Instrumentation codée (CONFIRMÉ)

- **Erreurs** : intégration Sentry côté backend (surveillance des erreurs techniques) — activation en production **à confirmer** (V-16).
- **Métriques** : infrastructure de monitoring déclarée dans l'architecture du dépôt (Prometheus, Better Stack) avec files BullMQ exposées (y compris listes de dead-letter pour la modération).
- **Journaux** : journalisation applicative (logger), journalisation des actions administratives (listes et actions sur signalements tracées), journaux d'erreurs assumés dans la Privacy Policy (§9/§10).
- **Événements produit** : plan d'événements analytiques documenté (`docs/ANALYTICS_EVENTS.md`) — destination et activation à confirmer.

## Ce qui n'est pas établi

- Tableaux de bord, alertes, SLO formalisés et revus : le dépôt contient des intentions (`docs/OBSERVABILITY_SLOS.md`) mais aucune preuve d'exploitation effective (astreinte, revues).
- La supervision ne vaut pas réaction : sans procédure d'incident (fiche `04-INCIDENT-RESPONSE.md`), les alertes restent des signaux sans destinataire désigné.

## Recommandation

Avant lancement public : définir 3–5 indicateurs critiques (erreurs auth, backlog des files DLQ, échecs de nettoyage de suppression, latence API), un canal d'alerte avec responsable nommé, et une revue hebdomadaire des incidents — le tout consigné ici au fur et à mesure.
