# Audit Git et vérification d'intégrité — MyCultureMatch

> Audit en lecture seule, réalisé avant toute intégration. Aucune commande modifiant l'état du dépôt n'a été exécutée pour cet audit (ni `add`, `commit`, `push`, `reset`, `clean`, `checkout`, `restore`, `stash`, `switch`). Le présent rapport est le seul fichier créé par la mission (71e fichier documentaire, dans `docs/06-operations/`).
> État de référence attendu : branche `feat/messaging-reliability-realtime`, HEAD `7a6155a`, sauvegarde externe `mcm-legal-backup-20261216-021520.zip` (SHA-256 `F91B…65CB`).

## 1. Résumé exécutif

- **Branche et HEAD conformes** : `feat/messaging-reliability-realtime`, `7a6155af394055a136e2f14328880866ee70d1ba`.
- **Rien n'est stagé** ; 14 fichiers trackés modifiés (travaux antérieurs des lanes DOC-002/backend + missions documentaires), aucun conflit.
- **Inventaire documentaire conforme** : 70 nouveaux fichiers de la mission de documentation globale, répartis exactement comme spécifié (00:5, 01:7, 02:13, 03:10, 04:10, 05-legal:6, 06:9, 07:6, maîtres:4), **zéro doublon de contenu** (hashes tous distincts), liens internes valides après triage, références `fichier:ligne` résolues à 36/37 (1 collision de nom de fichier expliquée, cible vérifiée).
- **Sauvegarde externe valide** : présente, SHA-256 identique à l'attendu, archive intègre (16 entrées, `testzip` sans erreur) — non restaurée.
- **Verdict : intégration CONDITIONNELLE** — dépôt sain et inventaire propre, sous réserve des conditions du §9/§10 (baseline DOC-002 d'abord ou commit conjoint assumé pour `DocsSections.tsx`, staging par groupes avec pathspecs explicites, aucune intégration sans autorisation).

## 2. État Git constaté

- `git status --branch --short` : `## feat/messaging-reliability-realtime` ; 14 ` M` + 19 `??` (groupes répertoriés compressés) = **33 lignes**.
- `git diff --cached --stat` : **vide** (rien de stagé).
- `git diff --stat` : 14 fichiers, **1328 insertions(+), 41 deletions(-)** (diff complet mesuré : 1881 lignes).
- `git ls-files --others --exclude-standard` : **85 fichiers untracked dépliés** (dont les 70 nouveaux documents, 6 notes `legal-research/`, 3 contenus juridiques, 2 composants docs, `DocsPage.tsx`, `e2e/docs.spec.ts`, `backend/test-db.mjs`, archive MinIO).
- Aucune suppression trackée (`git diff --name-status` : 14 × `M`, aucun `D`/`A`/`R`).

## 3. Comparaison avec l'état précédent

| Repère | Avant la mission globale | Après |
|---|---|---|
| Entrées `git status --short` | 21 (14 M + 7 groupes ??) | 33 (14 M + 19 groupes ??) |
| Delta | +12 groupes untracked = les 8 dossiers documentaires (00, 01, 02, 03, 04, 06, 07, `legal/`) + 4 livrables maîtres à la racine de `docs/` | conforme à l'inventaire |
| Diff tracké | 1326+/40- (mesuré après P2) | 1328+/41- — delta +2/−1 expliqué par les edits P2 antérieurs (`SidebarFooter` 47→50 ins., segment routeur) ; **la mission globale n'a touché aucun fichier tracké** (tous ses fichiers sont untracked) |
| Branche / HEAD / staged | inchangés | inchangés |

Aucune divergence inexpliquée.

## 4. Inventaire des fichiers modifiés (trackés — 14)

| Fichier | Diff | Attribution (preuve) |
|---|---|---|
| `backend/docker-compose.yml` (14 l.) | modifié | Lane backend préexistante (présente dès l'audit initial) |
| `package-lock.json` racine (+3) | `engines.node >=20` ajouté | Lane backend préexistante — **à ne pas confondre** avec le lock web |
| `myculturematch-web/package.json` (+1) | `react-markdown ^10.1.0` | Mission intégration Markdown (diff = 1 ligne, vérifié) |
| `myculturematch-web/package-lock.json` (+1207/−7) | arbre react-markdown ; bloc `mime` réémis sans changement de version | Mission intégration Markdown (lock propre avant l'installation) |
| `myculturematch-web/src/vite-env.d.ts` (+5) | déclaration `*?raw` | Mission intégration Markdown |
| `src/App.tsx`, `src/lib/router.ts`, `src/stores/useUIStore.ts`, `src/components/layout/parts/SidebarFooter.tsx`, `src/components/auth/AuthFooter.tsx`, `GuestSidebarPanel.tsx`, `src/pages/AboutPage.tsx`, `src/components/settings/sections/PrivacySection.tsx` | routage Docs, garde visiteur, liens, `docsSection` | **DOC-002** (créés le 15/12) — avec ajouts postérieurs des missions documentaires : segment `regles` (router), retarget « Rules » + « Terms of Use » (SidebarFooter) |
| `myculturematch-web/vite.config.ts` (1 l.) | proxy `/api` → `:3004` | Lane environnement préexistante |

## 5. Inventaire des nouveaux documents

Mission de documentation globale — **70 fichiers** (comptage machine, zéro doublon de contenu par SHA-256) :

- `docs/00-reference/` : 5 (README, GLOSSARY, SOURCE_REGISTER, VALIDATION_REGISTER, CHANGELOG)
- `docs/01-product/` : 7 · `docs/02-functional/` : 13 · `docs/03-technical/` : 10 · `docs/04-data-security/` : 10
- `docs/legal/` : 6 (dont `legal-research/` : 2) — propositions marquées, ne remplacent pas `docs/legal-research/` existant
- `docs/06-operations/` : 9 (+ le présent rapport = 10e)
- `docs/07-presentations/` : 6 · Maîtres à la racine de `docs/` : 4 (`MASTER-DOCUMENTATION-INDEX`, `DOCUMENTATION-AUDIT-REPORT`, `DECISIONS-AND-ACTIONS`, `PROJECT-READINESS-ASSESSMENT`)
- **Absents/inattendus/mal placés : aucun.** Aucun fichier existant déplacé ou supprimé (les documents juridiques publics restent à `content/legal/`, inchangés par cette mission : empreintes relevées `privacy EC255C…`, `conditions 3347E5…`, `guidelines F66D19…`).

Contrôles de contenu : 157 références `.md` internes examinées — après triage (globs `*`, accolades `{…}`, noms de fichiers de `content/legal/`, `CLAUDE.md` racine), **0 lien réellement cassé** ; 37 références `fichier:ligne` examinées — 36 résolues avec lignes valides après expansion des préfixes abrégés propres au projet (`backend/src/modules/...`, `docs/...`) ; 1 cas « OVERFLOW » apparent = collision de nom (`onboarding.schemas.ts` existant en deux exemplaires ; la cible citée, `lib/onboarding.schemas.ts:85`, a été vérifiée ligne 85 par grep lors de P4).

## 6. Résultat de vérification de la sauvegarde

- Chemin : `C:\Users\pc\AppData\Local\Temp\opencode\mcm-legal-backup-20261216-021520.zip`
- **SHA-256 calculé = `F91B1D12B7124791513FB96B38B4BB68349AFD9920034BFC80E39644559365CB`** — identique à l'empreinte attendue ✅
- Taille 82 410 octets ; 16 entrées ; `testzip()` sans erreur (intégrité vérifiée sans extraction ni modification) ✅
- Contenu non restauré, conformément à la consigne. La sauvegarde reste un filet valable pour les fichiers de la mission d'intégration Markdown qu'elle contient.

## 7. Risques de perte ou d'écrasement

| Risque | Fichiers concernés | Mitigation |
|---|---|---|
| Perte des untracked (checkout/clean d'une autre lane) | 85 fichiers, dont tout le travail documentaire non commité | Sauvegarde externe (partielle : périmètre intégration) + commits par groupes (§9) — **la documentation globale (70 fichiers) n'est couverte par aucune sauvegarde externe à ce jour** |
| Écrasement du fichier partagé | `DocsSections.tsx` (DOC-002 + recâblage Markdown + segment regles) | Baseline owner d'abord (voie A) ou commit conjoint assumé ; restitution vérifiée disponible hors dépôt (`CA7F…DF7A`) |
| Confusion des deux lockfiles | `package-lock.json` racine (lane backend) vs `myculturematch-web/package-lock.json` (mission doc) | Pathspecs explicites uniquement ; jamais d'ajout de racine |
| Commit pollué inter-lanes | Index actuellement vide — tout `git add -A` embarquerait 14 trackés + 85 untracked | Groupes du §9 + `git diff --cached --stat` avant chaque commit |
| Perte de la baseline de référence | Original DOC-002 restitué uniquement en temporaire hors dépôt | À copier dans le dépôt au moment du commit baseline (owner), avec vérification d'empreinte |

## 8. Anomalies et incohérences détectées

| # | Constat | Fichier(x) | Gravité / action |
|---|---|---|---|
| A-01 | Citations `fichier:ligne` en préfixes abrégés (ex. `love/love.rules.ts:3`) non résolubles depuis la racine sans connaître `backend/src/modules/` | Fiches 02/03/04 (36/37 refs concernées) | Mineure — normaliser les chemins complets avant commit si souhaité ; preuves valides |
| A-02 | Collision de nom : deux `onboarding.schemas.ts` (web `lib/` 65+ l. utiles vs autre) — la référence `:85` vise le web, vérifiée | `02-ACCOUNT-AND-AUTHENTICATION.md` | Mineure — préciser le chemin complet |
| A-03 | `docs/legal/` (propositions) voisine de `docs/legal-research/` (recherche) : risque de confusion de lecture | `docs/legal/*` | Mineure — README d'index le documente ; conserver les deux |
| A-04 | `SidebarFooter.tsx:16` porte l'erreur `tsc` préexistante `BrandMarkIcon` dans un fichier touché par DOC-002 + P2 | `SidebarFooter.tsx` | Préexistante, non introduite par l'audit ni par P2 (ligne inchangée) |
| A-05 | Le présent rapport porte le total documentaire à 71 fichiers | `06-operations/10-...` | Information — comptage §5 hors rapport |
| A-06 | Aucune sauvegarde externe ne couvre encore les 70 fichiers de la documentation globale | Dossiers 00–07 | **Action recommandée avant intégration** : ré-export ZIP daté (même discipline que la sauvegarde P1) |

Aucune anomalie bloquante d'intégrité (contenu, sauvegarde, historique) n'a été détectée.

## 9. Plan de staging proposé (non exécuté — groupes logiques)

Chaque groupe : `git add -- <pathspecs explicites>` → `git diff --cached --stat` (contrôle) → commit dédié. Jamais d'ajout global.

| Groupe | Contenu | Pathspecs | Contrôle avant commit |
|---|---|---|---|
| **G1 — Baseline DOC-002** (owner) | Pages/routeur/store/liens/e2e DOC-002 + `DocsSections.tsx` **original restitué** (empreinte `CA7F…DF7A` vérifiée après copie) | `src/pages/DocsPage.tsx src/lib/router.ts src/stores/useUIStore.ts src/App.tsx src/components/docs/DocsSections.tsx src/components/layout/parts/SidebarFooter.tsx src/components/auth/AuthFooter.tsx src/components/layout/parts/GuestSidebarPanel.tsx src/pages/AboutPage.tsx src/components/settings/sections/PrivacySection.tsx e2e/docs.spec.ts` (chemins relatifs web) | `git diff --cached --stat` = uniquement ces fichiers ; hash de l'original copié |
| **G2 — Dépendances Markdown** | `react-markdown` | `myculturematch-web/package.json myculturematch-web/package-lock.json myculturematch-web/src/vite-env.d.ts` | +1 ligne package.json ; lock = arbre react-markdown seul |
| **G3 — Contenus juridiques publics** | 3 `.md` + recâblage (dont segment `regles`, renvoi CGU, retarget sidebar) | `src/content/legal/ src/components/docs/MarkdownLegal.tsx` + hunks `DocsSections.tsx`/`router.ts`/`SidebarFooter.tsx` post-baseline (`git add -p`) | Diff vs baseline = 4 hunks annoncés ; hash final `DocsSections` = `C9BD…A585` |
| **G4 — Recherche juridique interne** | `docs/legal-research/` (6) | `docs/legal-research` | Aucun fichier public dedans |
| **G5 — Documentation globale** | 70 fichiers dossiers 00–07 + maîtres + présent audit | `docs/00-reference docs/01-product docs/02-functional docs/03-technical docs/04-data-security docs/legal docs/06-operations docs/07-presentations docs/MASTER-DOCUMENTATION-INDEX.md docs/DOCUMENTATION-AUDIT-REPORT.md docs/DECISIONS-AND-ACTIONS.md docs/PROJECT-READINESS-ASSESSMENT.md` | Comptage 71 avec l'audit ; `git status` restant = lanes backend uniquement |

Hors groupes (à laisser aux owners) : `backend/docker-compose.yml`, `package-lock.json` racine, `vite.config.ts`, `backend/test-db.mjs`, `backups/`.

Séquence recommandée : sauvegarde externe des 70 fichiers (A-06) → G1 par l'owner DOC-002 → branche `feat/legal-docs-markdown` → G2 → G3 → G4 → G5 → vérifications (`lint` : 10 erreurs préexistantes tolérées/documentées, build, E2E docs).

## 10. Recommandation finale

**Intégration CONDITIONNELLE.** Le dépôt est intact, la sauvegarde valide, l'inventaire conforme et sans doublon, les chevauchements cartographiés et isolables par groupes. Conditions avant toute intégration : (1) décision humaine sur `DocsSections.tsx` (baseline owner voie A, ou commit conjoint assumé) ; (2) sauvegarde externe récente des 70 fichiers (A-06) ; (3) staging exclusivement par pathspecs explicites avec contrôle `diff --cached --stat` à chaque groupe ; (4) normalisation facultative des citations abrégées (A-01/A-02). Aucune commande de ce plan n'a été exécutée ; toute intégration attend une autorisation explicite.
