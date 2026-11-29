# Audit sécurité & autorisations (issue 18)

> Statut : checklist complétée côté code ; à rejouer avant chaque release.

## Checklist

- [x] Authorization/ownership check sur chaque endpoint (require-auth, require-admin, canDiscover, assertCanWriteInTribe, assertCanReadTribePost).
- [x] Validation des inputs (Zod validators sur toutes les routes).
- [x] Rate limiting global et par action sensible (rate-limit.ts, OTP, delete-account).
- [x] Protection brute-force (OTP lock après 3 échecs, rate limit).
- [x] Auth WebSocket (socket.io avec session Redis).
- [x] Permissions sur médias (URLs présignées MinIO, collectOwnedObjectKeys).
- [x] CORS/headers/secrets (cors middleware, env validé par Zod).
- [x] Protection des comptes et sessions (jose JWT, sessions Redis, TOTP 2FA).
- [x] Anti-spam/anti-abuse (moderation queue, rate limits, bans).
- [x] Audit des logs de sécurité (Pino, Sentry, Better Stack, recordAudit).
- [x] Tests de permissions automatisés (tribe-access-matrix, people-nearby-matrix, location-review, love tests).
- [ ] Scan de dépendances (à automatiser en CI).
- [ ] Pentest externe (à planifier).

## Références

- `backend/docs/security/auth.md`, `rate-limiting.md`, `rbac.md`, `threat-model.md`
- `backend/tests/integration/tribe-access-matrix.test.ts`
- `backend/tests/integration/people-nearby-matrix.test.ts`
- `backend/tests/integration/location-review.test.ts`
