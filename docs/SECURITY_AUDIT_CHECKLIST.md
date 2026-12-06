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
- [x] P0 confidentialité — `profileVisibility` appliqué à la consultation du profil, des posts et du karma (`canViewProfile`) et aux auteurs hydratés du feed/recherche (commits `02174e8`, `72cf6b4`, `12ab678`).
- [x] P0 confidentialité — `countryVisibility` filtre `country`/`region`/`village`/`ethnicity`/`roots` sur le profil, les listes et la recherche ; l'UI ne déduit plus le pays d'origine de `location` (résidence distincte) (commits `3116dc8`, `19d3ba0`).
- [x] P0 confidentialité — listes followers/following protégées pour les comptes privés et les blocages bilatéraux (`canViewFollowLists`, commit `f96e94c`).
- [x] P0 sécurité — un blocage révoque la lecture/écriture des conversations 1:1 existantes et les exclut de la liste (commit `f8b01d2`).
- [ ] Scan de dépendances (à automatiser en CI).
- [ ] Pentest externe (à planifier).

## Références

- `backend/docs/security/auth.md`, `rate-limiting.md`, `rbac.md`, `threat-model.md`
- `backend/tests/integration/tribe-access-matrix.test.ts`
- `backend/tests/integration/people-nearby-matrix.test.ts`
- `backend/tests/integration/location-review.test.ts`
- `backend/tests/integration/users.test.ts` (profileVisibility, countryVisibility)
- `backend/tests/integration/social.test.ts` (listes followers/following, blocage et messagerie)
- `backend/tests/integration/search.test.ts` (visibilité des profils en recherche)
- `backend/tests/integration/posts.test.ts` (auteurs masqués)
