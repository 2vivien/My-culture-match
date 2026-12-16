# Fonctionnalité Love (rencontre)

## Objectif

Expliquer Love comme un module distinct du social classique : éligibilité, consentements, propositions, matchs et conversations dédiées.

## Principes (CONFIRMÉS dans le code)

- **Séparation stricte** : Love et Follow sont indépendants — un match Love ne crée aucune relation de suivi ni ne modifie les compteurs d'abonnés ; un suivi ne crée aucun match (`CONSENT_TRUST_SAFETY.md:17-19`, tables `love_matches` / `follows` distinctes).
- **18 ans et plus, vérifié côté serveur** : constante `LOVE_MIN_AGE=18` ; l'admissibilité refuse les profils sans date de naissance ou mineurs, et les candidats mineurs sont exclus des listes (`love.admissibility.ts:27-36`, `love.swipe.ts:42`). Les filtres d'âge des recherches Love sont bornés à [18, 100] côté API.
- **Double activation** : Love exige l'activation explicite des deux personnes ; les likes respectent la matrice de visibilité et le réglage « propositions » du destinataire.
- **Propositions séparées** : chaque proposition est acceptée ou refusée indépendamment ; un match mutuel ouvre une conversation dédiée.

## Parcours type

1. L'utilisateur active Love et complète son profil Love (préférences, tranches d'âge recherchées).
2. Il découvre des profils éligibles (adultes, consentements compatibles), like ou passe.
3. Si la personne aimée a aussi liké et accepté la proposition, un match est créé et une conversation dédiée s'ouvre — sans aucun effet sur leurs relations de suivi.

## Données impliquées

Profil Love, préférences, likes/propositions, matchs, conversations dédiées, quotas de recherche (clés temporaires dans Redis). Ces données figurent dans l'export personnel (profil Love, matchs) et sont supprimées avec le compte (cascades + purges secondaires, voir `04-data-security/07`).

## Exemple concret

Sara, 27 ans, active Love avec « propositions : personnes ayant activé Love » et une tranche 25–35 ans. Un membre de 17 ans ne peut ni apparaître dans ses résultats ni la liker ; un adulte qui n'a pas activé Love non plus. Quand Karim accepte sa proposition, leur match ouvre une conversation — mais ni l'un ni l'autre ne devient abonné de l'autre automatiquement.

## Limites et vigilance

- La compatibilité culturelle affichée dans les suggestions Love relève du moteur de recommandation (plans internes) ; aucune promesse de résultat n'est faite aux utilisateurs.
- L'activation explicite et les refus sont la protection principale : insister après un refus ou contourner par un autre compte est interdit par les Règles (§4) et peut être sanctionné.
- Documents : Règles §4 ; Privacy §5 ; `docs/LOVE_CONVERSATIONAL_MATCHMAKING.md` (plan interne).
