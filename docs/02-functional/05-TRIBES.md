# Tribus (communautés)

## Objectif

Expliquer le modèle communautaire de MyCultureMatch : création, rôles, règles propres, publications, événements, sondages et gouvernance interne — le cœur social du produit.

## Structure et rôles (CONFIRMÉ dans le code)

Chaque Tribu a trois rôles (`tribes.sanctions.policy.ts:2`) :

| Rôle | Pouvoirs vérifiés |
|---|---|
| **Owner** (créateur/administrateur) | Définit et modifie les règles de la tribu ; promeut/rétrograde les modérateurs ; tranche les candidatures ; seul à sanctionner un modérateur et à lever la sanction d'autrui |
| **Modérateur** | Épingle les publications, traite les signalements ouverts de la tribu, sanctionne les membres ; variante `moderator_delete` pouvant supprimer des publications |
| **Membre** | Publie, commente, participe aux événements et sondages, signale |

La hiérarchie des sanctions est codée : un modérateur sanctionne des membres, jamais l'owner ni lui-même ; une sanction active prononcée par autrui ne peut être levée que par l'owner ou son auteur (`tribes.sanctions.service.ts:37-55`). L'owner ne peut pas quitter sa propre tribu ; à la suppression de son compte, la propriété est transférée au modérateur le plus ancien, sinon au membre le plus ancien.

## Vie de la tribu

- **Création** par un membre (devient owner), avec avatar, description, règles initiales.
- **Adhésion** : rejoindre, demandes d'adhésion résolues par owner/modérateurs selon les réglages de la tribu.
- **Contenus** : publications de tribu (épinglables par les modérateurs), commentaires, événements, sondages.
- **Règles propres** : CRUD réservé à l'owner — elles s'ajoutent aux règles globales (Community Guidelines) sans pouvoir les contredire (voir `/regles` §7).
- **Signalements** : une tribu ou une de ses publications peut être signalée ; la liste des signalements ouverts est réservée owner/modérateurs (`tribes.routes.ts:258-292`).
- **Candidatures modération** : un membre peut postuler ; l'owner (ou un modérateur) accepte/refuse, avec permissions optionnelles.

## Exemple concret

Une Tribu « Rythmes d'Afrique de l'Ouest » est créée par Fatou (owner). Elle publie les règles de la tribu (publications sourcées, pas de publicité), promeut deux modérateurs. Quand un membre poste un contenu promotionnel répété, un modérateur le sanctionne selon la politique interne ; le membre conteste auprès de Fatou — seule habilitée à lever une sanction qu'elle n'a pas prononcée. Si Fatou supprime son compte, la tribu passe au modérateur le plus ancien au lieu de devenir publique par erreur.

## Limites et vigilance

- Les sanctions internes sont des **pouvoirs codés**, mais leur échelle publique (types de sanctions, durées, notification) n'est pas arrêtée — d'où les marqueurs des Règles (§7, §10) et la décision V-14 (charte des modérateurs).
- La modération de plateforme reste le filet de sécurité au-dessus des tribus ; les délais de traitement ne sont pas promis publiquement.
- Référence : `docs/05-legal/TRIBES-GOVERNANCE.md` (proposition de gouvernance à valider).
