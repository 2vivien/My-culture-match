# Contrôles de confidentialité & visibilité (issue 4)

> Statut : implémenté côté backend et web.

## Préférences persistées côté serveur (`user_location_settings` + `users`)

- Profil public / privé (`users.isPrivate`).
- Découverte dans Explore/search (`canDiscover`).
- Visibilité des attributs (racines, langues, localisation) via `viewableFieldsFor` (consent.service).
- Qui peut envoyer un message / une demande de connexion (consent matrix).
- Partage de position : `sharingEnabled`, `visibility` (everybody/friends/nobody), `precision` (approximate/area), `ghostMode`, `audienceMode` (default/selected/except), `expiresAt`.
- Masquage présence/en ligne et activité.
- Suppression/export des données (voir `LEGAL_PRIVACY_GOVERNANCE.md`).
- Privacy by default pour les nouveaux comptes (valeurs par défaut restrictives).

## Endpoints

- `GET/PATCH /api/settings` (préférences, 2FA, email).
- `GET/PATCH /api/location/settings` (partage, visibilité, précision, ghost, audience, expiration).
- `POST /api/location/heartbeat`, `GET /api/location/nearby`.

## Références

- `backend/src/modules/location/location.schema.ts`, `location.privacy.ts`, `location.policy.ts`, `location.nearby.filter.ts`
- `backend/src/modules/consent/consent.service.ts`
- `docs/CONSENT_TRUST_SAFETY.md`
