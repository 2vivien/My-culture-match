# Prestataires et transferts

## Objectif

Distinguer prestataires techniques identifiés, fournisseurs externes potentiels et services réellement activés — et marquer ce qui doit être confirmé contractuellement.

## Cartographie (statut par prestataire)

| Prestataire | Fonction | Données transmises | Statut |
|---|---|---|---|
| Infrastructure propre (PostgreSQL, Redis, Meilisearch, MinIO) | Base, cache/files, recherche, médias — opérés par l'équipe | Toutes les données du service | CONFIRMÉ (architecture) ; pays d'hébergement À CONFIRMER |
| **Brevo** | Emails transactionnels | Adresses email, contenus transactionnels | PARTIELLEMENT CONFIRMÉ (intégration codée) — activation prod à confirmer |
| **Sentry** | Erreurs techniques serveur | Événements d'erreur | PARTIELLEMENT CONFIRMÉ |
| **Google** | OAuth + polices | Identifiant de connexion ; requêtes de polices | PARTIELLEMENT CONFIRMÉ |
| **Apple** | OAuth | Identifiant de connexion | PARTIELLEMENT CONFIRMÉ |
| **OpenFreeMap** | Tuiles cartographiques | Zone de carte consultée (requêtes tuiles) | PARTIELLEMENT CONFIRMÉ |
| **DiceBear** | Avatars par défaut | Graine publique de l'avatar | PARTIELLEMENT CONFIRMÉ |
| **Fournisseur d'embeddings externe** (compatible OpenAI) | Vecteurs de la mémoire relationnelle | Textes de conversations bornés, **uniquement si configuré** | NON VÉRIFIÉ (activation) — mode local par défaut dans le code |
| **Configuration d'IA/d'assistance** (service front) | Aide à la conversation annoncée | À établir | NON VÉRIFIÉ en exposition |

## Transferts

Aucun pays de traitement n'est affirmé dans les documents publics : l'hébergement des prestataires et les garanties de transfert sont **à documenter contractuellement** (décision V-04). La Privacy Policy (§13) porte le marqueur et s'interdit toute localisation inventée — y compris pour l'infrastructure « propre », dont la localisation n'est pas établie par le dépôt.

## Règles de conduite proposées

1. Tenir un registre des sous-traitants vivant (finalité, données, pays, contrat, activation) — amorce : le présent document.
2. Ne jamais activer un fournisseur externe traitant du contenu privé (embeddings) sans l'avoir inscrit à la Privacy Policy et aux registres.
3. Vérifier l'activation réelle (configuration de production) avant toute mention nominative publique.
4. En cas de changement de prestataire : mettre à jour la cartographie, la Privacy Policy (§8) et notifier selon la procédure alors en vigueur.
