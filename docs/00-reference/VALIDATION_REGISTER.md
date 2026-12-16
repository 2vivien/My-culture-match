# Registre des validations

## Objectif

Identifier, en un seul endroit, les informations qui **ne doivent pas** être présentées comme confirmées tant qu'une validation métier, juridique ou technique n'a pas eu lieu. Ce registre consolide les marqueurs `[À CONFIRMER PAR L'ÉQUIPE]` des documents publics et les points ouverts des audits.

## Comment l'utiliser

- Avant toute publication externe d'un document : vérifier que les items le concernant sont soldés ou que le marqueur reste visible.
- Avant de retirer un marqueur : exiger la preuve correspondante (décision écrite, contrat prestataire, capture de configuration prod, avis juridique) et consigner la date dans ce registre.

## Registre

### Bloquant — juridique et conformité

| # | Point à valider | Documents / sections | Preuve attendue |
|---|---|---|---|
| V-01 | Identité légale du responsable de traitement, adresse, contact droits/DPO | Privacy §1, §11 | Décision d'entreprise + avis juridique |
| V-02 | Bases légales par traitement, dont intérêts légitimes (mémoire relationnelle, recommandations) | Privacy §7 | Avis juridique |
| V-03 | Seuils d'âge 16/18 au regard des législations pays (consentement numérique, mineurs) ; alignement des docs techniques mentionnant 18 ans global | Les trois documents ; `shared/utils/age.ts`, `love.rules.ts` | Décision produit + avis juridique |
| V-04 | Pays d'hébergement/transfert et garanties par prestataire ; activation réelle (prod) de Brevo et du fournisseur d'embeddings externe | Privacy §6, §8, §13 | Contrats prestataires + configuration prod |
| V-05 | Conservation : inactifs, journaux, sauvegardes (durées) ; délais effectifs de suppression des fichiers | Privacy §9, §12 | Procédure d'exploitation + tests de suppression |
| V-06 | Autorité de contrôle compétente et articulation RGPD / loi ivoirienne n°2013-450 | Privacy §11 | Avis juridique |
| V-07 | Clauses de responsabilité, droit applicable, juridiction (CGU) | CGU §9, §12 | Conseil juridique |
| V-08 | Étendue/durée/révocabilité de la licence sur les contenus utilisateurs | CGU §5 | Conseil juridique |
| V-09 | Notification des modifications substantielles (canal, délai, version en vigueur) | Les trois documents | Décision produit/juridique |

### Bloquant — gouvernance et exploitation

| # | Point à valider | Documents / sections | Preuve attendue |
|---|---|---|---|
| V-10 | Échelle des sanctions plateforme, seuils d'escalade, notification au membre | CGU §8 ; Règles §10 | Décision Trust & Safety |
| V-11 | Canal de recours, pièces, délais de réponse | Règles §11 ; CGU §8 | Décision + procédure écrite |
| V-12 | Traitement des signalements : délais indicatifs, retour d'information au signaleur | Règles §9 | Procédure opérationnelle |
| V-13 | Périmètre réel de la file `moderation.scan` (contenus couverts, heuristiques, intervention humaine) | Règles §10 | Revue du worker de modération |
| V-14 | Charte des modérateurs de tribu (candidature, devoirs, supervision) | Règles §7 | Décision communauté |
| V-15 | Politique éditoriale sur la désinformation | Règles §6 | Décision éditoriale |

### Technique — à confirmer par l'équipe technique avant affirmation publique

| # | Point à valider | Où la preuve se trouverait |
|---|---|---|
| V-16 | Activation en production : Brevo, Sentry, OAuth Google/Apple, tuiles cartographiques externes, DiceBear, fournisseur d'embeddings externe | Configuration de production (variables d'environnement), contrats |
| V-17 | Indicateurs de troncature de l'export (absents du code lu en P4) — le plafond 10 000/liste est confirmé, le signalement à l'utilisateur ne l'est pas | `backend/src/modules/users/account.export.ts` |
| V-18 | Couverture exacte du worker `moderation.scan` et des contrôles heuristiques | `backend/src/modules/moderation/`, `backend/src/index.ts` |
| V-19 | Effacement effectif dans les sauvegardes après suppression de compte | Procédure de sauvegarde/restauration |
| V-20 | État du code : 10 erreurs TypeScript préexistantes (hors documentation) ; systématiser `npm run lint` vert avant toute release | `tsc --noEmit` (erreurs listées dans `06-operations/02-TESTING-AND-QUALITY.md`) |

## État d'alimentation

Registre créé avec la documentation de référence ; il doit être mis à jour à chaque décision soldée (date, preuve, documents modifiés). Source détaillée : `docs/legal-research/FINAL_DOCUMENTATION_AUDIT.md` et `DECISIONS_ATTENDUES.md`.
