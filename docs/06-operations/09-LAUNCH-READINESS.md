# Préparation au lancement

## Objectif

Répondre honnêtement à la question « sommes-nous prêts à lancer ? » — par domaine, avec les critères qui manquent.

## Verdict par domaine

| Domaine | État | Reste à faire avant lancement public |
|---|---|---|
| **Fonctionnel** | Mature sur le périmètre cœur (comptes, profils, Tribus, messagerie, Love, découverte, localisation opt-in) | Trancher les points produit ouverts (charte modérateurs, politique désinformation) |
| **Technique** | Build vert, CI complète, tests d'intégration/E2E existants | Résorber les 10 erreurs `tsc` préexistantes ; verrouiller la discipline migrations |
| **Données & confidentialité** | Mécanismes codés solides (consentement serveur, export, suppression détaillée) | Décisions V-01…V-06 (identité, bases légales, âges, transferts, conservation) |
| **Juridique** | Documents structurés et honnêtes (brouillons avancés, marqueurs explicites) | Validation par un conseil : les 8 décisions bloquantes de `DECISIONS_ATTENDUES.md` |
| **Gouvernance/modération** | Mécanismes codés (signalements, rôles, appels) | Échelle de sanctions, délais, recours effectif, responsable modération nommé |
| **Exploitation** | CI/déploiement outillés | Sauvegardes testées, astreinte, runbook incident, canal de support publié |

## Critères minimaux de lancement proposés

1. `tsc` vert et suite E2E documentaire verte sur le build de production.
2. Décisions bloquantes V-01…V-09 tranchées et marqueurs retirés **avec preuves**.
3. Adresse de contact publique fonctionnelle (support + droits) et premiers délais internes tenus.
4. Test de restauration de sauvegarde daté et réussi ; durées de purge post-suppression écrites.
5. Baseline DOC-002 et intégration documentaire commitées proprement (branche dédiée), sans perte inter-lanes.
6. Activation des prestataires vérifiée en configuration de production (Brevo, embeddings, Sentry, OAuth) et alignée sur la Privacy Policy.

## Conclusion

Le produit est **techniquement construisible et testable**, la documentation est **exploitable pour une revue** ; le lancement public exige en revanche les décisions juridiques et les fondations d'exploitation listées ci-dessus. Ce document doit être relu et daté à chaque franchissement de critère — il ne décrète pas un lancement.
