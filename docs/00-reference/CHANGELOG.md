# Journal des modifications de la documentation

## Objectif

Tracer l'évolution de la documentation de référence et des documents juridiques publics, afin de savoir quelle version d'un texte a été en vigueur à une date donnée.

## Entrées

### Documentation de référence globale — création initiale

- Création des dossiers `00-reference` à `07-presentations` et des livrables maîtres (`MASTER-DOCUMENTATION-INDEX.md`, `DOCUMENTATION-AUDIT-REPORT.md`, `DECISIONS-AND-ACTIONS.md`, `PROJECT-READINESS-ASSESSMENT.md`), à partir de l'audit du dépôt (branche `feat/messaging-reliability-realtime`, HEAD `7a6155a`).
- Aucun document juridique public modifié dans cette étape ; les documents existants sont référencés, pas réécrits.

### P4 — Finalisation des documents juridiques (brouillons avancés)

- `privacy-policy.md` restructurée (14 sections) avec limites d'export/suppression explicites ; `conditions.md` complétée en CGU contractuelles (12 sections) avec renvois vers les Règles ; `community-guidelines.md` confirmé cohérent sans retouche.
- Création de `docs/legal-research/FINAL_DOCUMENTATION_AUDIT.md` et `docs/legal-research/DECISIONS_ATTENDUES.md`.

### P2 — Intégration des Community Guidelines

- Création de `community-guidelines.md` (12 sections, brouillon fondé sur les mécanismes codés safety/consent/tribes).
- Route publique `/regles` ajoutée au système documentaire ; lien sidebar « MyCultureMatch Rules » retargeté vers les Guidelines ; lien « Terms of Use » distinct vers les CGU ; renvoi ajouté au §3 des CGU ; cas E2E `/regles` ajouté.
- Vérifications : build vert, E2E documentaires visiteurs 10/10.

### Intégration Markdown + DOC-002 (origine des documents publics)

- Pages documentaires publiques (DOC-002) : `DocsPage`, segments `/confidentialite`, `/conditions`, `/donnees`, `/consentement`, `/aide`, accès visiteur, liens de navigation.
- Migration des contenus Confidentialité/Conditions vers des sources Markdown versionnées rendues par `react-markdown` (`MarkdownLegal`), sans `dangerouslySetInnerHTML` ; sauvegarde externe horodatée de la mission.
- Restitution vérifiée de l'original DOC-002 de `DocsSections.tsx` (SHA-256 `CA7F…DF7A`, 207 lignes) permettant l'attribution exacte des contributions DOC-002 / Markdown (4 hunks).

## Convention

Ajouter une entrée datée à chaque modification substantielle d'un document public ou de référence, en précisant : fichiers touchés, nature du changement, validations effectuées. Les versions publiées restent celles affichées en tête de chaque page (`DOCS_VERSION_LINE` côté application) tant que la décision de publication (registre des validations) n'est pas soldée.
