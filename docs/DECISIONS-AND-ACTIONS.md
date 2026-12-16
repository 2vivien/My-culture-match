# Décisions et actions attendues

## Objectif

Registre consolidé des décisions que seuls les responsables (juridique, produit, technique, exploitation) peuvent prendre, pour solder les marqueurs des documents publics et préparer le lancement.

## Décisions bloquantes pour publication

| # | Décision | Pourquoi | Conséquence si en suspens | Responsable à solliciter | Priorité | Documents |
|---|---|---|---|---|---|---|
| D-01 | Identité légale du responsable de traitement + adresse + contact droits/DPO | Privacy §1/§11 inexploitables sans elles | Politique incomplète ; droits inopposables | Direction + conseil juridique | **Bloquante** | Privacy |
| D-02 | Bases légales par traitement (dont intérêts légitimes IA/recommandations) | Exigence d'information ; fonde les droits | Traitements sans fondement documenté | Conseil juridique | **Bloquante** | Privacy |
| D-03 | Validation des seuils 16/18 par pays + alignement des docs internes (18 global) | Divergence code/docs ; mineurs concernés | Exposition juridique sur les mineurs | Produit + conseil | **Bloquante** | Les trois |
| D-04 | Pays de transfert + activation réelle des prestataires (Brevo, embeddings externes, Sentry, OAuth, tuiles) | Les mentions nominatives exigent la preuve | Affirmations publiques fausses ou transferts non déclarés | Technique + juridique | **Bloquante** | Privacy §8/§13 |
| D-05 | Conservation : inactifs, journaux, sauvegardes (durées + purge post-suppression) | Promesses de suppression tenables | Données résiduelles non déclarées | Technique + juridique | **Bloquante** | Privacy §9/§12 |
| D-06 | Échelle des sanctions, notification, canal et délais de recours | Recours effectif = condition de crédibilité de la modération | Décisions contestables sans voie claire | Trust & Safety + juridique | **Bloquante** | CGU §8 ; Règles §9–§11 |
| D-07 | Responsabilité, droit applicable, juridiction | Cœur contractuel des CGU | CGU incomplètes/applicabilité fragile | Conseil juridique | **Bloquante** | CGU §9/§12 |
| D-08 | Étendue/durée/révocabilité de la licence contenus | Base d'utilisation licite des contenus | Usages post-résiliation contestables | Conseil juridique | **Bloquante** | CGU §5 |

## Décisions de gouvernance et d'exploitation

| # | Décision | Pourquoi | Conséquence si en suspens | Responsable | Priorité | Documents |
|---|---|---|---|---|---|---|
| D-09 | Délais de traitement des signalements + retour au signaleur | Tenir (ou ne pas promettre) un niveau de service | Attentes irréalistes ; confiance | Modération | Haute | Règles §9 |
| D-10 | Charte des modérateurs de tribu + supervision | Qualité des décisions locales | Arbitraire local, conflits | Communautés | Haute | Règles §7 ; `docs/legal/TRIBES-GOVERNANCE.md` |
| D-11 | Périmètre de la modération automatisée à décrire (ou à ne pas mentionner) | Honnêteté publique | Sur-promesse de couverture | Technique | Haute | Règles §10 |
| D-12 | Politique désinformation | Cadre éditorial manquant | Traitement incohérent des contenus | Direction | Moyenne | Règles §6 |
| D-13 | Notification des modifications substantielles + dates d'effet (3 documents) | Opposabilité des mises à jour | Versions contestables | Produit + juridique | Haute | Les trois |
| D-14 | Canal de support publié + triage + délais internes | Sans contact, aucun droit ne s'exerce | Utilisateurs sans recours | Exploitation | **Bloquante*** | Privacy §11 ; Aide |
| D-15 | Sauvegardes éprouvées + test de restauration daté | Continuité et promesses de suppression | Perte de données irrécupérable | Technique | Haute | Privacy §9/§12 |
| D-16 | Résorber les 10 erreurs `tsc` + intégrer le test de consentement au périmètre Vitest | Qualité de release | Dette croissante, régressions silencieuses | Technique | Haute | CI |
| D-17 | Committer la baseline DOC-002 puis la branche documentaire dédiée (voie A) | Sécuriser l'existant non commité | Perte inter-lanes en cas d'opération Git hasardeuse | Owners des lanes | Haute | Git |

\* D-14 est bloquante en pratique pour toute ouverture publique, bien qu'elle soit d'ordre exploitation.

## Actions techniques recommandées (sans décision juridique)

- Vérifier en configuration de production l'activation réelle des prestataires (D-04) et consigner les preuves.
- Tester une restauration complète (BD + médias) et dater le résultat (D-15).
- Mettre la file `moderation.scan.dlq` sous surveillance avec responsable nommé.
- Aligner le libellé « Terms of Use » de la sidebar (anglais) avec la version française des CGU si la langue de l'interface évolue.
