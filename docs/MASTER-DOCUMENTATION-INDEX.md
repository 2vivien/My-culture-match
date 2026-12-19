# Index maître de la documentation MyCultureMatch

## Objectif

Permettre de naviguer dans toute la documentation de référence et les documents existants, selon le besoin du lecteur.

## Lecture rapide

- **15 minutes** : `07-presentations/EXECUTIVE-SUMMARY.md`
- **Vision complète** : `07-presentations/PRODUCT-PRESENTATION.md`
- **État et décisions** : `PROJECT-READINESS-ASSESSMENT.md` + `DECISIONS-AND-ACTIONS.md`

## 00 — Référentiel (`docs/00-reference/`)

| Document | Contenu |
|---|---|
| `README.md` | Point d'entrée, conventions de lecture (statuts de preuve) |
| `GLOSSARY.md` | Termes produit, conduite et techniques |
| `SOURCE_REGISTER.md` | Registre des sources et preuves utilisées |
| `VALIDATION_REGISTER.md` | Points à valider avant affirmation publique |
| `CHANGELOG.md` | Journal des modifications documentaires |

## 01 — Vision et stratégie produit (`docs/01-product/`)

`01-PRODUCT-OVERVIEW` (vue d'ensemble) · `02-PROBLEM-STATEMENT` (problème et besoins) · `03-MARKET-AND-CONTEXT` (contexte, sans étude inventée) · `04-VALUE-PROPOSITION` · `05-TARGET-AUDIENCES` · `06-PRODUCT-POSITIONING` · `07-PRODUCT-SCOPE` (périmètre démontré/partiel/prévu).

## 02 — Fonctionnement fonctionnel (`docs/02-functional/`)

`01-FUNCTIONAL-OVERVIEW` (cartographie) · `02-ACCOUNT-AND-AUTHENTICATION` · `03-USER-PROFILES` · `04-SOCIAL-INTERACTIONS` · `05-TRIBES` · `06-MESSAGING` · `07-LOVE-FEATURE` · `08-DISCOVERY` · `09-LOCATION-FEATURES` · `10-AI-FEATURES` · `11-NOTIFICATIONS` · `12-USER-JOURNEYS` · `13-BUSINESS-RULES`.

## 03 — Architecture et technique (`docs/03-technical/`)

`01-SYSTEM-OVERVIEW` · `02-FRONTEND-ARCHITECTURE` · `03-BACKEND-ARCHITECTURE` · `04-DATA-ARCHITECTURE` · `05-INFRASTRUCTURE` · `06-SYSTEM-DATA-FLOWS` · `07-THIRD-PARTY-INTEGRATIONS` · `08-AUTHORIZATION-ARCHITECTURE` · `09-MEDIA-AND-UPLOADS` · `10-DEPLOYMENT-AND-ENVIRONMENTS`.

## 04 — Données, confidentialité et sécurité (`docs/04-data-security/`)

`01-DATA-INVENTORY` · `02-DATA-PROCESSING-MAP` · `03-AI-AND-PERSONAL-DATA` · `04-LOCATION-PRIVACY` · `05-MESSAGING-PRIVACY` · `06-DATA-RETENTION` · `07-DATA-EXPORT-AND-DELETION` · `08-SECURITY-CONTROLS` · `09-PROVIDERS-AND-TRANSFERS` · `10-SECURITY-INCIDENTS`.

## 05 — Juridique et gouvernance (`docs/legal/` — propositions à valider)

`MODERATION-POLICY.md` · `REPORTING-PROCEDURE.md` · `ENFORCEMENT-AND-APPEALS.md` · `TRIBES-GOVERNANCE.md` · `legal-research/LEGAL-DECISIONS.md` · `legal-research/REGULATORY-APPLICABILITY.md`. Documents publics conservés à leur place : `/conditions`, `/confidentialite`, `/regles` (sources dans `myculturematch-web/src/content/legal/`) ; recherche interne dans `docs/legal-research/`.

## 06 — Exploitation et qualité (`docs/06-operations/`)

`01-OPERATIONS-OVERVIEW` · `02-TESTING-AND-QUALITY` · `03-MONITORING-AND-OBSERVABILITY` · `04-INCIDENT-RESPONSE` · `05-USER-SUPPORT` · `06-MODERATION-OPERATIONS` · `07-BACKUP-AND-RECOVERY` · `08-RISK-REGISTER` · `09-LAUNCH-READINESS`.

## 07 — Présentation et synthèse (`docs/07-presentations/`)

`EXECUTIVE-SUMMARY` · `PRODUCT-PRESENTATION` · `TECHNICAL-PRESENTATION` · `LEGAL-AND-PRIVACY-BRIEF` · `PARTNER-BRIEF` · `FAQ`.

## Livrables maîtres (racine de `docs/`)

| Document | Rôle |
|---|---|
| `MASTER-DOCUMENTATION-INDEX.md` | Le présent index |
| `DOCUMENTATION-AUDIT-REPORT.md` | Ce qui a été examiné, découvert, limite de l'audit |
| `DECISIONS-AND-ACTIONS.md` | Registre consolidé des décisions attendues |
| `PROJECT-READINESS-ASSESSMENT.md` | Maturité par domaine, critères explicites |

## Documentation historique préexistante

Les fichiers plats de `docs/` (stratégie, algorithmes, audits datés, plans) restent les sources historiques citées dans le registre des sources ; en cas de divergence avec le code, le code fait foi.
