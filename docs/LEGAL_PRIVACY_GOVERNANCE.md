# Gouvernance des données & conformité (issue 20)

> Statut : fondations implémentées côté code ; documents légaux à finaliser avec le juridique.

## Implémenté côté produit

- **Suppression de compte** : `DELETE /api/users/me` (ré-authentification OTP, purge DB/médias/recherche/cache, succession des tribus).
- **Export de données** : `GET /api/users/me/export` (JSON).
- **Consentement** : `modules/consent` (consent.service, consent.policy, tests).
- **Blocage / signalement** : `modules/safety` (safety.service), report utilisateur/contenu.
- **Visibilité & confidentialité** : `modules/location` (sharingEnabled, visibility, precision, ghostMode, audienceMode, expiration), `modules/users` (profil public/privé, discovery).
- **Rétention** : TTL Redis (sessions 30 j, OTP 5 min, cache 5 min), expiration de position, statut deleted des posts.

## À finaliser (hors code)

- Terms of Service, Privacy Policy, politique de modération, politique IA/traitement des données.
- Documentation des fournisseurs tiers (Brevo, Sentry, MinIO/S3, Meilisearch).
- Politique de conservation des conversations et médias.
- Procédure de demande/suppression de données (DSAR).
- Data Protection Impact Assessment (DPIA) si nécessaire.

## Références

- `docs/CONSENT_TRUST_SAFETY.md`
- `docs/ARCHITECTURE.md` §2.2 (modules consent, safety, location)
- `backend/docs/security/auth.md`, `rbac.md`, `threat-model.md`
