# Fondation Trust & Safety (issue 2)

> Statut : fondations implémentées.

## Implémenté

- **Report** utilisateur/contenu/message : `modules/reports`, routes `/api/reports`, file d'administration.
- **Block / unblock** : `modules/safety` (safety.service), `blocks` table, bidirectionnel.
- **Mute** : sanctions de tribu (mute) + blocage.
- **Modération** des profils, posts et médias : `modules/moderation` (queue BullMQ), `modules/admin`.
- **Anti-spam / anti-abus** : rate limiting (rate-limit.ts), quota Love, limites par action.
- **Détection de comptes suspects** : heuristiques dans moderation.queue.
- **Historique des actions de modération** : `recordAudit` (audit.service).
- **File de modération admin** : `/api/admin/reports`.
- **Système d'appel/contestation** : à finaliser (roadmap).
- **Règles de conservation et audit des événements de sécurité** : Pino/Sentry/Prometheus/Better Stack.

## Références

- `backend/src/modules/safety/safety.service.ts`
- `backend/src/modules/moderation/moderation.queue.ts`
- `backend/src/modules/admin/admin.routes.ts`
- `backend/src/modules/consent/consent.service.ts`
- `docs/CONSENT_TRUST_SAFETY.md`
- `backend/docs/security/threat-model.md`
