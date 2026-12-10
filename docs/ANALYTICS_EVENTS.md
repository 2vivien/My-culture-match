# Analytics & funnel produit (issue 13)

> Statut : taxonomy définie ; instrumentation à implémenter.

## Événements à instrumenter

- signup_started, signup_completed
- onboarding_started, onboarding_completed
- profile_completed
- culture_explored
- profile_viewed
- match_generated, match_explained_viewed
- follow_sent, follow_accepted, follow_declined
- first_message_sent, first_message_replied
- conversation_started
- report_submitted, user_blocked
- retention D1, D7, D30

## KPIs

- Activation (signup → profile completed)
- Match rate (match_generated / profile_viewed)
- Follow acceptance rate
- First-message rate
- Conversation rate & depth
- Retention D1/D7/D30
- Report/abuse rate
- Culture discovery engagement

## Implémentation prévue

- Table `product_events` (userId, event, properties jsonb, createdAt).
- Endpoint `POST /api/analytics/event` (authentifié, rate-limited).
- Agrégation via requêtes SQL / vue admin `/api/admin/analytics`.
- Dashboard Grafana ou page admin.

## Références

- `backend/src/modules/admin/admin.service.ts` (analyticsQuerySchema)
- `docs/OBSERVABILITY_SLOS.md`
