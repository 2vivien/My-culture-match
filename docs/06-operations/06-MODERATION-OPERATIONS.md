# Opérations de modération

## Objectif

Décrire, au niveau opérationnel, comment la modération humaine et technique s'organise réellement — et ce qui reste à formaliser.

## Organisation technique (CONFIRMÉ)

- **Premier niveau — Tribus** : les modérateurs de tribu voient et traitent les signalements ouverts de leur espace ; l'owner tranche et supervise.
- **Plateforme** : liste administrative des signalements, actions par signalement, ban/unban codés, historique des actions, appels codés.
- **Filtres techniques** : anti-spam des messages sortants, limitation de débit, file `moderation.scan` (+ DLQ) pour certains contenus (périmètre exact du worker **partiellement confirmé**).
- **Auto-protection membre** : blocage immédiat, masquage, réglages de contact.

## Organisation humaine (NON ÉTABLIE)

Aucun organigramme de modération, aucun niveau de service, aucune charte des modérateurs de tribu, aucun processus de formation/supervision n'est documenté dans le dépôt. La **politique** de modération est en projet (`docs/legal/MODERATION-POLICY.md`) ; les décisions V-10 à V-15 restent ouvertes.

## Risques opérationnels immédiats

- **Charge** : volume de signalements inconnu ; files DLQ à purger manuellement si personne ne les surveille.
- **Biais locaux** : des modérateurs de tribu peuvent être parties aux conflits ; d'où la primauté plateforme en cas de gravité et la règle « seul l'owner lève une sanction d'autrui ».
- **Délais** : aucun engagement public — c'est la position honnête actuelle, à faire évoluer par des engagements tenus, pas par des promesses.

## À mettre en place avant lancement

Désignation d'un responsable modération, file de priorisation (mineurs, menaces, fraude d'abord), gabarits de réponse aux membres, revue hebdomadaire des décisions contestées et des files DLQ.
