# Documentation de référence — MyCultureMatch

## Objectif

Ce dossier est le point d'entrée de la documentation de référence construite à partir de l'examen du dépôt (code, configuration, documentation interne et documents publics). Il permet à une personne qui ne connaît pas MyCultureMatch de comprendre le produit, son fonctionnement réel, son architecture, ses données, ses responsabilités et son état de préparation — sans confondre ce qui est démontré, ce qui est partiel et ce qui reste à valider.

## Comment naviguer

| Besoin | Point d'entrée |
|---|---|
| Vue d'ensemble en 15 minutes | `docs/07-presentations/EXECUTIVE-SUMMARY.md` |
| Tout le projet, de façon exhaustive | `docs/MASTER-DOCUMENTATION-INDEX.md` |
| Comprendre le produit et ses raisons d'être | `docs/01-product/` |
| Comprendre chaque fonctionnalité | `docs/02-functional/` |
| Comprendre la technique | `docs/03-technical/` |
| Données, confidentialité, sécurité | `docs/04-data-security/` + les documents publics `/confidentialite` |
| Gouvernance et modération | `docs/05-legal/` + les documents publics `/conditions`, `/regles` |
| Exploitation, qualité, risques | `docs/06-operations/` |
| État de préparation et décisions en attente | `docs/PROJECT-READINESS-ASSESSMENT.md`, `docs/DECISIONS-AND-ACTIONS.md` |

## Conventions de lecture

Chaque affirmation importante est qualifiée :

- **CONFIRMÉ** — preuve vérifiable dans le code ou la documentation interne ;
- **PARTIELLEMENT CONFIRMÉ** — mécanisme démontré, portée ou activation non établie ;
- **À CONFIRMER** — validation métier, juridique ou technique requise ;
- **NON VÉRIFIÉ** — aucune preuve suffisante dans le dépôt ;
- **PRÉVU** — annoncé ou spécifié, non démontré comme implémenté.

La présence d'un module dans le code ne signifie pas qu'il est activé en production. Les documents distinguent systématiquement *ce que le code permet*, *ce qui est configuré* et *ce qui est effectivement utilisé* — lorsque l'information existe.

## Relation aux documents existants

Cette documentation **complète** sans les déplacer ni les réécrire :

- documents publics utilisateurs : `myculturematch-web/src/content/legal/{conditions,privacy-policy,community-guidelines}.md` (brouillons avancés, marqueurs juridiques conservés) ;
- recherche juridique interne : `docs/legal-research/` (dont `FINAL_DOCUMENTATION_AUDIT.md` et `DECISIONS_ATTENDUES.md`) ;
- documentation historique du dépôt : les fichiers plats de `docs/` (stratégie, algorithmes, audits datés) restent la mémoire des travaux ; le présent référentiel les cite sans les supplanter.

## Limites de cette documentation

Elle décrit l'état du dépôt au moment de l'audit global (branche `feat/messaging-reliability-realtime`, HEAD `7a6155a`). Les travaux non commités (DOC-002, intégration Markdown) en font partie intégrante et sont signalés comme tels. Aucune décision juridique n'est tranchée ici : les points en `[À CONFIRMER PAR L'ÉQUIPE]` renvoient au registre `VALIDATION_REGISTER.md`.
