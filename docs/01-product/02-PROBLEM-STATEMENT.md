# Problème et besoins

## Objectif

Formuler le problème auquel MyCultureMatch répond, tel qu'il peut être déduit de la documentation interne et du produit construit — en distinguant le documenté du déduit.

## Le constat de départ

Sur les plateformes sociales généralistes, les liens culturels sont traités comme des contenus : on suit un hashtag, un créateur, un thème. La relation — durable, réciproque, communautaire — y est rare et fragile. Pour des personnes dont l'identité culturelle est centrale (diaspora, familles mixtes, mobilités professionnelles ou étudiantes, conversions culturelles par intérêt), cette organisation produit trois frustrations récurrentes, que la documentation interne du projet (*à confirmer* comme formulation d'origine des fondateurs — elles sont déduites du produit construit) :

1. **Trouver « les siens » et les autres cultures dans un même lieu.** Les groupes existants sont dispersés, peu gouvernés, et la découverte y est algorithmique et opaque.
2. **Passer de la consommation à la relation.** Échanger durablement suppose des communautés structurées (Tribus), une messagerie suivie et une mémoire des échanges — pas seulement un fil de publications.
3. **Rencontrer sans perdre le contrôle.** Les applications de rencontre classiques séparent mal social et amoureux, et laissent peu de prise sur qui peut approcher, quand et comment.

## Besoins utilisateurs reconstruits

| Besoin | Traduction produit (démontrée) |
|---|---|
| Exprimer ses racines et ses langues | Profil culturel explicite (origines déclarées, langues, pays, intention) — `02-functional/03-USER-PROFILES.md` |
| Rejoindre et animer des communautés culturelles | Tribus avec rôles (owner, modérateurs, membres), règles propres, événements, sondages — `02-functional/05-TRIBES.md` |
| Échanger en confiance | Messagerie privée temps réel, blocage prioritaire, anti-spam, réglages d'initiation de conversation — `02-functional/06-MESSAGING.md` |
| Rencontrer dans un cadre consenti | Love séparé du suivi, double activation, 18+, propositions acceptées/refusées séparément — `02-functional/07-LOVE-FEATURE.md` |
| Découvrir autour de soi, sans s'exposer | Carte de proximité opt-in, précision/audience/expiration réglables, mode fantôme — `02-functional/09-LOCATION-FEATURES.md` |
| Garder la main sur ses données | Visibilités champ par champ, export JSON, suppression de compte — `02-functional/13-BUSINESS-RULES.md`, `04-data-security/07-DATA-EXPORT-AND-DELETION.md` |

## Ce que le problème n'est pas

MyCultureMatch ne vise pas à remplacer un réseau social généraliste : pas de fil « tout public » indifférencié comme cœur du produit, pas de monétisation publicitaire documentée comme modèle (des pistes figurent dans `docs/MONETIZATION_PLAN.md` — PRÉVU, non démontré dans le code lu). Le produit se définit d'abord par la **qualité des liens** (communautés gouvernées, consentement granulaire) plutôt que par le volume de contenus.

## Limites de cette formulation

Aucune enquête utilisateur, aucun personas validé et aucune étude de marché formelle n'ont été retrouvés dans le dépôt. Les besoins ci-dessus sont **déduits** du produit construit et des documents de stratégie internes ; ils doivent être confirmés par les responsables produit avant toute communication externe (voir `VALIDATION_REGISTER.md`).
