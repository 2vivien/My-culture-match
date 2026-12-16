# Inventaire des données personnelles

## Objectif

Lister les catégories de données personnelles traitées par MyCultureMatch, leur source et leur sensibilité — base de tout le dossier confidentialité.

## Inventaire (CONFIRMÉ par le code et l'export)

| Catégorie | Données | Source | Sensibilité |
|---|---|---|---|
| Compte | Email, nom, pseudonyme, avatar, date de naissance, genre, situation | Inscription/onboarding | Élevée (naissance : contrôles d'âge ; email : identifiant de connexion) |
| Culturel | Origines déclarées (« racines »), pays de résidence, langues, intention | Déclaration utilisateur | Élevée (révèle des affiliations ; peut toucher à des catégories protégées selon contexte) |
| Contenus | Publications, commentaires, réactions, sondages, événements, stories, médias (image/vidéo/audio) | Utilisateur | Variable (peut contenir des données de tiers) |
| Communications | Conversations, messages envoyés **et reçus**, réactions, épingles, accusés, messages temporels, capsules | Utilisateurs | Élevée (contenu privé ; voir §03/05) |
| Relations | Suivis/demandes, blocages, masquages, signalements (émetteur et cible) | Utilisateur + modération | Moyenne à élevée |
| Love | Profil Love, préférences/filtres, likes, propositions, matchs, conversations dédiées | Utilisateur + mutualité | Élevée (vie amoureuse ; 18+ uniquement) |
| Localisation | Positions partagées (précision réglable), réglages de carte, liens de partage | Opt-in utilisateur | Élevée (trajectoires possibles) |
| Préférences | Visibilités et consentements par réglage, préférences de notification, date d'acceptation des conditions | Utilisateur | Moyenne (révèle les choix de protection) |
| IA | Phases/thèmes/scores de mémoire relationnelle, vecteurs de conversations, conversations avec agents IA | Traitement automatisé | Élevée (inférences sur les échanges privés) |
| Techniques | Sessions, codes OTP, présence, journaux d'erreurs, événements analytiques | Système | Faible à moyenne (identifiants techniques) |

## Ce qui n'est pas collecté (d'après le code lu)

- Aucune vérification d'identité documentaire (l'âge repose sur la naissance déclarée).
- Aucun paiement intégré n'a été établi dans le code lu (monétisation = PRÉVU, voir `01-product/07-PRODUCT-SCOPE.md`).
- Aucun contenu de messagerie n'est présenté comme chiffré de bout en bout.

## Usage

Cet inventaire alimente directement la Privacy Policy (§2–§7) et la carte des traitements (`02-DATA-PROCESSING-MAP.md`). Toute nouvelle catégorie doit y être ajoutée avant sa mise en production — avec sa finalité, ses destinataires et sa durée.
