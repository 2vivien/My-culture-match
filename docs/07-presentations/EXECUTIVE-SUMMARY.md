# Résumé exécutif

## En une phrase

MyCultureMatch est une plateforme sociale interculturelle — Tribus gouvernées, messagerie privée, rencontre Love distincte du social, découverte située — construite sur un monorepo React 19 / Hono / PostgreSQL, dont les mécanismes de consentement, d'export et de suppression sont démontrés dans le code, mais dont la **validation juridique et l'exploitation publique restent à achever**.

## Le problème

Les plateformes sociales traitent la culture comme un centre d'intérêt ; les personnes pour qui les racines, les langues et les traditions sont centrales (diasporas, mobilités, curieux interculturels) y trouvent mal des communautés durables, une messagerie suivie et un cadre de rencontre maîtrisé.

## La solution

- **Profils culturellement renseignés** (racines déclarées, langues, pays), suggestions fondées sur ces seules déclarations.
- **Tribus gouvernées** : rôles owner/modérateur/membre codés, règles propres, sanctions hiérarchisées, signalements de premier niveau.
- **Deux plans séparés** : suivi social ≠ Love (18+, double activation, propositions distinctes, conversations dédiées).
- **Consentement appliqué côté serveur**, champ par champ ; blocage prioritaire ; localisation opt-in temporaire et réglable.
- **Droits dans l'application** : export JSON (plafonné, documenté) et suppression de compte complète et détaillée.

## État réel (preuves)

- **Fonctionnel** : cœur livré et testable (build vert, E2E documentaires 10/10 en visiteur).
- **Technique** : architecture monorepo et files BullMQ en place ; 10 erreurs TypeScript préexistantes à résorber avant release.
- **Confidentialité** : mécanismes codés solides ; bases légales, identité du responsable, pays de transfert et activation de certains prestataires **non établis** — marqueurs conservés dans les documents publics.
- **Exploitation** : CI sérieuse ; sauvegardes testées, astreinte, canal de support et procédures d'incident **à construire**.

## La décision qui compte maintenant

Obtenir la validation juridique (responsable, bases légales, âges 16/18, transferts, responsabilité) et les arbitrages de gouvernance (sanctions, recours, délais) listés dans `docs/DECISIONS-AND-ACTIONS.md`, puis committer proprement l'existant (baseline DOC-002 + branche documentaire). La documentation de référence qui accompagne ce résumé permet à n'importe quel lecteur externe de vérifier chaque affirmation.
