# Confidentialité de la messagerie

## Objectif

Décrire la protection réelle des communications privées : stockage, accès, temps réel, mémoire associée — sans jamais revendiquer de chiffrement de bout en bout non démontré.

## État des lieux (CONFIRMÉ, sauf mention)

- **Stockage** : les messages sont conservés en base de données, tant que les comptes existent ; ils sont transmis en temps réel via Socket.IO et resynchronisés via REST.
- **Accès** : réservé aux participants de la conversation ; le blocage révoque immédiatement l'accès d'un participant bloqué aux conversations en tête-à-tête.
- **Initiation** : par défaut, seuls vos amis peuvent démarrer une conversation avec vous (réglage « Contact »).
- **Protections serveur** : limitation de débit et anti-spam (doublons, liens excessifs, mentions, motifs promotionnels) sur les messages sortants.
- **Messages temporels** : durée de vie limitée, suppression à expiration (médias associés inclus dans le recensement de nettoyage).
- **Mémoire relationnelle** : l'activité de messagerie alimente l'analyse décrite en `03-AI-AND-PERSONAL-DATA.md` — les membres doivent le savoir (Privacy §6).

## Ce qui n'est pas établi

- **Chiffrement de bout en bout** : aucune preuve technique dans le dépôt. Conséquence : les messages sont lisibles côté infrastructure ; les documents publics ne revendiquent pas l'E2EE, et tout support utilisateur doit tenir le même langage.
- **Rétention détaillée** des messages au-delà de la vie du compte (suppressions automatiques, archives) : marqueur Privacy §9.
- **Modération des messages** : le signalement de messages existe (cible de signalement codée) ; l'accès proactif des modérateurs au contenu des conversations privées n'est pas documenté comme systématique — ne pas l'affirmer dans l'un ou l'autre sens sans décision explicite.

## Export et suppression

L'export personnel ne contient que les messages **envoyés** par la personne (et non ceux reçus), plafonnés à 10 000 ; la suppression du compte efface les conversations des deux côtés par cascades, avec nettoyage asynchrone des médias associés.

## Conseils aux utilisateurs (repris dans les supports)

Ne pas partager de données sensibles (documents, coordonnées financières, codes) dans la messagerie ; préférer les canaux officiels pour tout sujet administratif ; signaler et bloquer plutôt que répondre aux sollicitations douteuses.
