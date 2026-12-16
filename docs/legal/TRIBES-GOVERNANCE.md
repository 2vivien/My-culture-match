# Gouvernance des Tribus — PROJET À VALIDER

> **Statut : proposition interne non approuvée.** Les rôles et pouvoirs codés sont distingués des règles de gouvernance à arrêter.

## Objectif

Fixer comment les communautés (Tribus) sont gouvernées : responsabilités de l'owner et des modérateurs, articulation avec la modération de plateforme, et limites.

## Gouvernance codée (CONFIRMÉ)

- **Rôles** : owner, modérateur (dont variante avec suppression de publications), membre (`tribes.sanctions.policy.ts:2`).
- **Pouvoirs** : l'owner définit les règles de la tribu, promeut/rétrograde les modérateurs, tranche les candidatures ; les modérateurs épinglent, traitent les signalements ouverts et sanctionnent les membres ; hiérarchie des sanctions appliquée côté serveur.
- **Continuité** : candidature à la modération possible ; à la suppression du compte de l'owner, transfert automatique au modérateur le plus ancien, sinon au membre le plus ancien.

## Principes proposés (À VALIDER)

1. **Primauté des règles globales** : une règle de tribu ne peut pas contredire les CGU ni les Règles de la communauté (déjà affirmé dans `/regles` §7).
2. **Responsabilité nommée** : chaque tribu active doit pouvoir identifier un owner joignable et, si elle est importante, au moins un modérateur.
3. **Modération de premier niveau, plateforme en filet** : les signalements de tribu sont traités localement ; la plateforme intervient en cas de gravité, d'inaction ou de conflit.
4. **Charte des modérateurs** : devoirs (impartialité, confidentialité des signalements, motivation des sanctions), incompatibilités (ne pas modérer un conflit personnel), supervision par l'owner — **à rédiger et adopter** (V-14).
5. **Inactivité** : sort des tribus sans owner actif (succession, archivage, fermeture) — **à définir** ; aujourd'hui seuls le transfert à la suppression de compte et les pouvoirs de plateforme sont codés.

## Risques si non gouverné

Tribus abandonnées ou captées, sanctions locales arbitraires, signalements sans réponse : la crédibilité des Règles de la communauté dépend de cette gouvernance autant que de la modération plateforme.

## Références

Règles `/regles` §7 ; code `backend/src/modules/tribes/` ; `docs/legal/MODERATION-POLICY.md`.
