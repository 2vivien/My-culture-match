# Glossaire MyCultureMatch

## Objectif

Définir les termes propres au produit et les concepts techniques ou juridiques indispensables pour lire la documentation de référence sans ambiguïté.

## Termes produit

| Terme | Définition |
|---|---|
| **Tribu (Tribe)** | Communauté créée par un membre autour d'une culture, d'une tradition ou d'un centre d'intérêt. Elle a un administrateur (owner), peut avoir des modérateurs nommés, des membres, ses propres règles, des publications, des événements et des sondages. |
| **Owner** | Administrateur d'une tribu : définit ses règles, nomme/révoque les modérateurs, seul habilité à sanctionner un modérateur ou à lever la sanction d'autrui. |
| **Modérateur de tribu** | Membre nommé par l'owner pour faire vivre l'espace (épingler, traiter les signalements de la tribu, sanctionner des membres). |
| **Follow / Suivi** | Relation sociale d'abonnement : suivre un profil public est immédiat ; suivre un profil privé exige une demande acceptée. Indépendant de Love. |
| **Love** | Fonctionnalité de rencontre réservée aux 18 ans et plus : profils dédiés, likes/propositions, match mutuel ouvrant une conversation dédiée. Ne crée jamais de relation de suivi. |
| **Match** | Rencontre mutuelle Love (les deux personnes s'acceptent), stockée dans `love_matches`. |
| **Racines** | Origines culturelles déclarées par l'utilisateur lors de l'inscription ou dans son profil. |
| **Découverte** | Ensemble des mécanismes par lesquels un membre peut être trouvé (suggestions, recherche, carte de proximité), gouverné par le réglage de visibilité « découverte ». |
| **Mode fantôme** | Réglage de la carte de proximité masquant la présence d'un membre tout en utilisant le service. |
| **Mémoire relationnelle** | Analyse automatisée d'une conversation produisant phases, thèmes et scores d'activité (module `relationship-memory`). Voir `04-data-security/03-AI-AND-PERSONAL-DATA.md`. |
| **Capsules temporelles** | Messages à durée de vie limitée (`temporal-messages`), supprimés à expiration. |

## Termes de conduite et de gouvernance

| Terme | Définition |
|---|---|
| **CGU** | Conditions générales d'utilisation (`/conditions`) : le contrat entre la plateforme et l'utilisateur. |
| **Règles de la communauté (Community Guidelines)** | Document de conduite (`/regles`) : comportements attendus/interdits, signalement, sanctions communautaires, recours. Distinct des CGU. |
| **Privacy Policy** | Politique de confidentialité (`/confidentialite`) : données traitées, finalités, destinataires, droits. |
| **Signalement (report)** | Action par laquelle un membre soumet un contenu ou un comportement à l'examen des modérateurs. |
| **Blocage (block)** | Action unilatérale d'un membre coupant immédiatement tout contact entrant ; prime sur tous les réglages. |
| **Mute (masquage)** | Action temporaire consistant à ne plus voir les contenus d'un membre, sans le bloquer. |
| **Recours (appeal)** | Contestation d'une décision de modération. Mécanisme codé côté plateforme ; modalités publiques à confirmer. |

## Termes techniques

| Terme | Définition |
|---|---|
| **Fanout** | Distribution d'une publication aux fils de ses abonnés (push dans Redis, compteurs flushés vers PostgreSQL). |
| **Embedding / vecteur** | Représentation mathématique d'un texte utilisée pour des calculs de similarité (recommandations, mémoire relationnelle). |
| **URL présignée** | Adresse temporaire signée permettant un téléversement direct vers le stockage objet (MinIO) sans exposer de clé. |
| **File BullMQ** | File de tâches asynchrones Redis (email, modération, indexation, médias, fanout…). |
| **Owner/presigned, DLQ** | DLQ (*dead letter queue*) : file des tâches en échec définitif, ex. `moderation.scan.dlq`. |
| **Responsable de traitement** | Entité qui décide des finalités et moyens des traitements de données personnelles (à identifier légalement — voir décisions en attente). |
| **Sous-traitant** | Prestataire traitant des données pour le compte du responsable (ex. envoi d'emails). |
