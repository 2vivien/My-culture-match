# Évaluation de préparation du projet

## Objectif

Évaluer la maturité de MyCultureMatch par domaine, avec des critères explicites — sans note arbitraire globale.

## Critères d'évaluation

Chaque domaine est noté **Prêt / Partiel / Non prêt** selon : le mécanisme est-il codé et testé ? La procédure est-elle écrite et tenue ? La validation responsable est-elle obtenue ? Un domaine « Prêt » exige les trois ; « Partiel » si le code existe sans procédure/validation complète.

## Évaluation par domaine

| Domaine | Niveau | Justification (critères) |
|---|---|---|
| **Produit fonctionnel** | **Partiel tendant vers Prêt** | Périmètre cœur codé et testable (comptes, Tribus, messagerie, Love, découverte, localisation) ; manquent les décisions produit ouvertes (charte modérateurs, désinformation) |
| **Technique** | **Partiel** | Architecture éprouvée en dev/CI (build vert, tests) ; freins : 10 erreurs `tsc`, migrations manuscrites à relire, sauvegardes non éprouvées |
| **Données & confidentialité** | **Partiel** | Mécanismes exemplaires côté code (consentement serveur, export borné, suppression détaillée) ; bases légales, identité, transferts et conservation complète **non validés juridiquement** |
| **Juridique** | **Non prêt** | Documents structurés et honnêtes mais en brouillons avancés : 8 décisions bloquantes ouvertes (identité, bases légales, âges, transferts, responsabilité, licence…) |
| **Gouvernance / modération** | **Partiel** | Outils codés (signalements, rôles, appels) ; échelle de sanctions, délais et recours effectif non arrêtés |
| **Exploitation** | **Non prêt** | CI/CD en place ; astreinte, runbooks, support publié et sauvegardes testées absents — l'outillage existe, l'exploitation humaine reste à construire |

## Synthèse

- **Compréhension interne** : *Prêt* — la documentation de référence permet à un nouveau venu (produit, technique, juridique) de comprendre le projet sans l'auteur d'origine.
- **Présentation externe** : *Prêt avec prudence* — les présentations du dossier 07 sont exploitables à condition de conserver leurs réserves (brouillons juridiques, activations à confirmer).
- **Revue technique** : *Prêt* — architecture, flux et limites sont sourcés et vérifiables.
- **Revue juridique** : *Prêt à soumettre* — les documents et la liste de décisions sont en état d'être examinés ; aucune validation n'est acquise.
- **Mise en production publique** : *Non prêt en l'état* — les critères de `06-operations/09-LAUNCH-READINESS.md` (tsc vert, décisions bloquantes soldées avec preuves, contact publié, sauvegarde restaurée, activation des prestataires vérifiée, baseline committée) ne sont pas tous remplis.

## Ce qui ferait basculer

La production publique devient envisageable lorsque : (1) un conseil a validé les documents et soldé D-01…D-08 ; (2) sanctions/recours/délais sont arrêtés et tenus (D-06, D-09) ; (3) l'exploitation est dotée d'un support joignable, de sauvegardes éprouvées et d'une astreinte (D-14, D-15) ; (4) le code est propre (`tsc` vert, D-16) et l'historique Git sécurisé (D-17).
