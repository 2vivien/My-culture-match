# Notifications

## Objectif

Décrire le système de notification : ce qui est notifié, où, et avec quelles limites vérifiées.

## Fonctionnement (CONFIRMÉ)

- **Notifications in-app** : demandes de suivi, likes/propositions Love, nouveaux messages, mentions et réponses, décisions de modération touchant le membre. Le badge de compteur et la page Notifications exposent l'état accumulé.
- **Modèle de données** : les notifications sont des enregistrements par utilisateur (`schema.notifications`), inclus dans l'export personnel (plafond 10 000).
- **Temps réel** : les signaux de messagerie et de présence passent par Socket.IO ; les notifications sont resynchronisées via REST/React Query (le socket invalide, l'API fait foi).
- **Emails transactionnels** : les codes de connexion et certaines notifications peuvent déclencher un email via Brevo (intégration codée dans `email/email.queue.ts`) — **activation en production à confirmer** (V-16).

## Réglages

Les préférences de notification font partie des paramètres du compte (`modules/settings`, onglet Notifications côté interface). Les réglages de confidentialité (visibilité, contact) déterminent en amont qui peut générer une notification.

## Exemple concret

Un profil privé reçoit une demande de suivi : une notification in-app apparaît, puis un email si la préférence est activée et que Brevo est configuré. Si le membre bloque ensuite le demandeur, plus aucune notification ne peut en provenir (blocage prioritaire côté serveur).

## Limites

- Aucun engagement de délai de délivrance n'est fait : les emails passent par une file asynchrone (`email` BullMQ) avec réessais.
- Les notifications ne sont pas une preuve de lecture par le destinataire ; les accusés de lecture de la messagerie sont un mécanisme distinct.
- Le périmètre exact des événements notifiables (plans dans `docs/ANALYTICS_EVENTS.md`) doit être re-vérifié avant toute promesse aux utilisateurs.
