# Registre des risques

## Objectif

Consolider les principaux risques du projet — techniques, fonctionnels, juridiques, opérationnels et de confidentialité — avec leur statut de preuve et l'action attendue. (Probabilités non chiffrées : aucune donnée d'exploitation ne permet de les estimer.)

| # | Risque | Domaine | Preuve / état | Action attendue |
|---|---|---|---|---|
| R-01 | Documents publics publiés avec des marqueurs juridiques non soldés (responsable, bases légales, transferts) | Juridique | 8 décisions bloquantes ouvertes (`DECISIONS_ATTENDUES`) | Validation juridique avant publication (V-01…V-09) |
| R-02 | Seuils d'âge (16/18) non conformes aux législations pays visées | Juridique / mineurs | Code cohérent 16/18 ; conformité légale non établie ; docs internes contradictoires | Avis juridique + alignement documentaire (V-03) |
| R-03 | Fournisseur d'embeddings externe activé sans déclaration (ou déclaré à tort) | Confidentialité | Code conditionnel ; prod non vérifiée | Vérifier la configuration, trancher la mention (§8 Privacy) (V-04) |
| R-04 | Promesse implicite d'E2EE ou d'anonymisation par des supports externes | Confidentialité | Aucune preuve E2EE ; localisation ré-identifiable | Langage public verrouillé (documents actuels conformes) ; formation des supports |
| R-05 | Suppression de compte comprise comme instantanée/totale alors que fichiers et sauvegardes sont différés | Confidentialité | Code : nettoyage asynchrone ; sauvegardes inconnues | Écrire les délais réels après test (V-05/V-19) |
| R-06 | Modération sans échelle publiée ni recours effectif au-delà du codé | Gouvernance | Mécanismes codés ; procédures V-10…V-15 ouvertes | Décisions Trust & Safety + politique validée |
| R-07 | File `moderation.scan` présentée comme exhaustive alors que la couverture est partielle | Produit / conformité | Queue + DLQ codées, worker partiel | Décrire le périmètre réel ou ne pas en parler (V-13) |
| R-08 | Dette TypeScript et pièges de migration (snapshots Drizzle) | Technique | 10 erreurs `tsc` préexistantes ; SQL ≥0011 manuel | `lint` vert avant release ; revue SQL systématique |
| R-09 | Absence de canal de contact/support publié | Exploitation | Aucune adresse dans l'application (signalé dans la Privacy) | Adresse + triage + délais internes (V-01) |
| R-10 | Sauvegardes non éprouvées (perte de données, restauration impossible) | Exploitation | Aucun test documenté | Programme de sauvegarde testée (fiche 07) |
| R-11 | Travaux non commités inter-lanes (DOC-002 + intégration) exposés à une perte | Gouvernance du dépôt | Sauvegarde externe réalisée ; baseline DOC-002 non encore commitée | Commit baseline owner puis branche dédiée (voie A) |
| R-12 | Traitement IA de conversations privées sans base légale documentée | Confidentialité / IA | Mémoire relationnelle codée ; fournisseur externe conditionnel | Base légale + information utilisateurs (V-02) |

## Lecture

Les risques dominants ne sont pas algorithmiques : ce sont des risques **juridiques documentaires** (R-01–R-03), **de promesses** (R-04–R-07) et **d'exploitation** (R-09/R-10). La technologie, elle, est globalement en place — c'est sa gouvernance qui doit mûrir avant le lancement public.
