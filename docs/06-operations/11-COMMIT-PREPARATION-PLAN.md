# Plan de préparation des commits documentaires G-A → G-D

> **Préparation uniquement — aucune commande de ce plan n'a été exécutée.** Ni `git add`, ni `git commit`, ni `git push` ne seront lancés sans autorisation explicite. Le présent fichier est le 72e document de la contribution (créé après la sauvegarde datée ; son empreinte sera calculée au moment du staging du groupe G-D).
> Sauvegarde de référence : `mcm-global-docs-backup-20261216-090451.zip`, SHA-256 `874F9D82F85812497E788B04AAFB2B1DFCC9843D28E840D17C333049475BCD12`.

## État Git constaté (contrôles préalables)

- Branche courante : `feat/myculturematch-documentation` ✅ (branche de départ `feat/messaging-reliability-realtime`, HEAD inchangé `7a6155af394055a136e2f14328880866ee70d1ba`).
- Staging : **vide** (`git diff --cached --name-status` sans sortie) ✅.
- Working tree : 14 fichiers trackés modifiés (lanes antérieures, inchangés) + untracked des contributions documentaires — aucun conflit, aucun merge en cours.
- Concordance sauvegarde : les **71 fichiers des groupes G-A…G-D présents au sol correspondent octet pour octet** au manifeste de la sauvegarde (0 mismatch, 0 absent) — aucune modification concurrente depuis la sauvegarde.

## Groupes — listes exactes

### G-A — Référentiel + produit (12 fichiers)
`docs/00-reference/{README,GLOSSARY,SOURCE_REGISTER,VALIDATION_REGISTER,CHANGELOG}.md` ;
`docs/01-product/{01-PRODUCT-OVERVIEW,02-PROBLEM-STATEMENT,03-MARKET-AND-CONTEXT,04-VALUE-PROPOSITION,05-TARGET-AUDIENCES,06-PRODUCT-POSITIONING,07-PRODUCT-SCOPE}.md`.

### G-B — Fonctionnel (13 fichiers)
`docs/02-functional/` : 01-FUNCTIONAL-OVERVIEW, 02-ACCOUNT-AND-AUTHENTICATION, 03-USER-PROFILES, 04-SOCIAL-INTERACTIONS, 05-TRIBES, 06-MESSAGING, 07-LOVE-FEATURE, 08-DISCOVERY, 09-LOCATION-FEATURES, 10-AI-FEATURES, 11-NOTIFICATIONS, 12-USER-JOURNEYS, 13-BUSINESS-RULES (tous `.md`).

### G-C — Technique + données/sécurité (20 fichiers)
`docs/03-technical/` : 01-SYSTEM-OVERVIEW → 10-DEPLOYMENT-AND-ENVIRONMENTS (10) ;
`docs/04-data-security/` : 01-DATA-INVENTORY → 10-SECURITY-INCIDENTS (10).

### G-D — Gouvernance, opérations, présentations, maîtres (27 fichiers au moment du staging)
`docs/legal/` : MODERATION-POLICY, REPORTING-PROCEDURE, ENFORCEMENT-AND-APPEALS, TRIBES-GOVERNANCE, legal-research/LEGAL-DECISIONS, legal-research/REGULATORY-APPLICABILITY (6) ;
`docs/06-operations/` : 01-OPERATIONS-OVERVIEW → 09-LAUNCH-READINESS, 10-GIT-INTEGRITY-AUDIT, **11-COMMIT-PREPARATION-PLAN (le présent fichier, hors sauvegarde — empreinte à calculer au staging)** (11) ;
`docs/07-presentations/` : EXECUTIVE-SUMMARY, PRODUCT-PRESENTATION, TECHNICAL-PRESENTATION, LEGAL-AND-PRIVACY-BRIEF, PARTNER-BRIEF, FAQ (6) ;
racine `docs/` : MASTER-DOCUMENTATION-INDEX, DOCUMENTATION-AUDIT-REPORT, DECISIONS-AND-ACTIONS, PROJECT-READINESS-ASSESSMENT (4).

## Commandes proposées par groupe (NON exécutées)

Règle commune, à chaque groupe : `add` par pathspecs de dossiers explicites (**jamais** `-A`/`'.'`) → contrôles `cached` comparés aux listes ci-dessus → commit seulement si les listes correspondent exactement.

### G-A
```powershell
git add -- docs/00-reference docs/01-product
git diff --cached --stat
git diff --cached --name-status   # attendu : exactement les 12 fichiers listés
git commit -m "docs(reference): add documentation framework, glossary and product strategy"
```
Risque spécifique : faible — dossiers créés par cette contribution, contenus vérifiés vs sauvegarde.

### G-B
```powershell
git add -- docs/02-functional
git diff --cached --stat
git diff --cached --name-status   # attendu : exactement les 13 fichiers listés
git commit -m "docs(functional): document modules, user journeys and business rules"
```
Risque spécifique : faible — dossier monomission ; vérifier uniquement l’absence de fichier étranger déposé entre-temps (comparaison de liste).

### G-C
```powershell
git add -- docs/03-technical docs/04-data-security
git diff --cached --stat
git diff --cached --name-status   # attendu : exactement les 20 fichiers listés
git commit -m "docs(technical): document architecture, data flows and data protection"
```
Risque spécifique : faible — dossiers monomission ; les chemins cités dans les fiches ont été audités (36/37 refs résolues, §8 du rapport d’intégrité).

### G-D
```powershell
git add -- docs/legal docs/06-operations docs/07-presentations docs/MASTER-DOCUMENTATION-INDEX.md docs/DOCUMENTATION-AUDIT-REPORT.md docs/DECISIONS-AND-ACTIONS.md docs/PROJECT-READINESS-ASSESSMENT.md
git diff --cached --stat
git diff --cached --name-status   # attendu : exactement les 27 fichiers listés (incl. le présent plan)
git commit -m "docs(operations): add governance proposals, operations guides and presentations"
```
Risques spécifiques : (1) le pathspec `docs/legal` ne matche **pas** `docs/legal-research/` (dossiers distincts) — le contrôle `--name-status` le prouve avant commit ; (2) le présent fichier (11-…) n’est pas dans la sauvegarde : calculer son SHA-256 au staging et l’annoncer dans le corps du commit.

## Exclusions absolues (ne jamais stager dans G-A…G-D)

- Lane DOC-002 : `src/pages/DocsPage.tsx`, `src/components/docs/*` (dont `DocsSections.tsx` partagé), `src/content/legal/*` (contenus des missions antérieures — groupe ultérieur, décision owner), `e2e/docs.spec.ts`, et tous les diffs trackés DOC-002 (`App.tsx`, `router.ts`, `useUIStore.ts`, footers, `AboutPage.tsx`, `PrivacySection.tsx`).
- Dépendances antérieures : `package.json`/lock web, `vite-env.d.ts` (groupe ultérieur séparé).
- Backend/env : `backend/docker-compose.yml`, lock racine, `vite.config.ts`, `backend/test-db.mjs`, `backups/`.
- `docs/legal-research/` (mission juridique antérieure — groupe séparé après décision, ne pas confondre avec `docs/legal/`).

## Ordre recommandé et vérifications après chaque commit

Ordre : **G-A → G-B → G-C → G-D** (fondations → fonctionnel → technique → gouvernance/présentation), un commit à la fois, arrêt immédiat en cas d’écart de liste. Après chaque commit :

1. `git log -1 --stat` — le commit contient exactement les fichiers du groupe.
2. `git status --short` — les groupes restants et les lanes étrangères sont toujours là, non stagés ; `git diff --cached` vide.
3. Échantillon d’empreintes du groupe vs manifeste de sauvegarde (`SHA256SUMS.txt` du ZIP) — concordance totale attendue (le fichier 11 est exclu de ce contrôle, calculé à part).
4. En fin de séquence : `git log --oneline -6` (4 commits doc sur `7a6155a`), `git diff HEAD --stat` = uniquement les 14 fichiers des autres lanes.

## Conditions d’arrêt

Arrêter et ne rien committer si : branche courante ≠ `feat/myculturematch-documentation` ; staging non vide avant un groupe ; listes `cached` divergentes ; empreinte d’un fichier du groupe différente du manifeste (modification concurrente) ; présence d’un fichier étranger dans un dossier de groupe. Reprendre uniquement après ré-audit de l’écart.

## Attente d’autorisation

Ce plan est **prêt à exécution**. Il ne sera appliqué (aucun `add`/`commit`/`push`) que sur autorisation explicite, groupe par groupe ou en séquence complète.
