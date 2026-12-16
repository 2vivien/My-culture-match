# Contrôles de sécurité

## Objectif

Lister les contrôles de sécurité **démontrés** dans le code, sans en extrapoler une posture globale ni inventer de certifications.

## Contrôles démontrés (CONFIRMÉ)

| Contrôle | Mécanisme | Preuve |
|---|---|---|
| Authentification | OTP email à durée courte, OAuth Google/Apple, sessions révocables | `modules/auth/` ; `session.service.ts:71-91` |
| Autorisation serveur | Consentements appliqués côté serveur (découverte, suivi, Love, contact, champs publics) ; blocage prioritaire | `CONSENT_TRUST_SAFETY.md:36` ; `consent/*` |
| Rôles et hiérarchies | Admin plateforme ; owner/modérateurs de tribu avec pouvoirs bornés | `admin/*`, `tribes/tribes.sanctions.policy.ts` |
| Anti-abus | Rate limiting (messages, réglages, endpoints sensibles), anti-spam sortant (doublons/liens/mentions/promo) | `shared/utils/rate-limit`, `CONSENT_TRUST_SAFETY.md:31-32` |
| Téléversements | URLs présignées à expiration courte, accès direct navigateur → MinIO | `uploads.service.ts:105` |
| Protection des exports | Lecture des secrets retirée avant sérialisation de l'export | `account.export.ts` (redaction) |
| Validation des entrées | Schémas Zod sur les routes (`@hono/zod-validator`), `.strict()` sur les liens de partage | Modules `*.schemas.ts`, `location/map-share-links.schemas.ts:7` |
| Configuration | Validation Zod au boot (échec franc si variable manquante) | `config/env.ts` |
| Traçabilité admin | Historique d'actions de modération, audit des actions admin | `safety.schemas`/historique, `admin.routes.ts` (journalisation) |
| Observabilité erreurs | Intégration Sentry (code) | Monitoring backend — activation à confirmer (V-16) |

## Ce qui n'est pas démontré (ne pas revendiquer)

- **Chiffrement de bout en bout** de la messagerie : non établi.
- **Certifications / audits externes** : aucun dans le dépôt (une checklist interne existe : `docs/SECURITY_AUDIT_CHECKLIST.md` — document de travail, pas une attestation).
- **Couverture exhaustive de la modération automatisée** : file `moderation.scan` réelle, périmètre du worker partiellement vérifié (V-13/V-18).
- **Sauvegardes et restauration éprouvées** : non documentées (V-19).

## Hygiène connue

La documentation interne du dépôt (`docs/HYGIENE.md`, audits datés `AUDIT_*_2026-11-30.md`) trace des sujets d'hygiène et corrections passées ; leur état actuel doit être re-vérifié avant réutilisation. Les 10 erreurs TypeScript préexistantes du frontend (voir `06-operations/02`) ne sont pas des failles de sécurité en soi, mais un signal de dette à résorber avant une mise en production sereine.
