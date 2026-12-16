# Intégrations tierces

## Objectif

Lister les prestataires et services externes identifiés, ce qu'ils reçoivent réellement, et ce qui reste à confirmer — le code prouve des intégrations, pas leur activation en production.

## Tableau des intégrations

| Prestataire / service | Rôle | Données échangées | Preuve | Activation prod |
|---|---|---|---|---|
| **Brevo** | Envoi des emails transactionnels (codes de connexion, notifications) | Adresses email des destinataires, contenus des messages transactionnels | `backend/src/modules/email/email.queue.ts:24-42` (API REST) | PARTIELLEMENT CONFIRMÉ — à vérifier en configuration |
| **Sentry** | Surveillance des erreurs serveur | Événements d'erreur techniques | Monitoring backend (`CLAUDE.md`, infra monitoring) | PARTIELLEMENT CONFIRMÉ |
| **Google** | OAuth « Continuer avec Google » ; polices web | Identifiant de connexion ; requêtes de polices | Modules auth + frontend | PARTIELLEMENT CONFIRMÉ |
| **Apple** | OAuth « Continuer avec Apple » | Identifiant de connexion | Modules auth | PARTIELLEMENT CONFIRMÉ |
| **OpenFreeMap** | Tuiles de la carte | Requêtes de tuiles (zone affichée) | Frontend carte | PARTIELLEMENT CONFIRMÉ |
| **DiceBear** | Génération d'avatars par défaut | Graine publique affichée | Documents publics/fonctionnement avatars | PARTIELLEMENT CONFIRMÉ |
| **Fournisseur d'embeddings externe** (compatible OpenAI) | Calcul de vecteurs pour la mémoire relationnelle | Textes de conversations (échantillons bornés) **uniquement si configuré** | `relationship-memory.v2.ts:28-38` (conditionné par variables d'environnement ; local `hash-96` par défaut) | NON VÉRIFIÉ — jamais présenté comme systématique |
| **Meilisearch / MinIO / Redis / PostgreSQL** | Recherche, médias, cache/files, base — infrastructure propre | Données du service | `docker-compose`, modules `infrastructure/` | CONFIRMÉ (dev/CI) ; hébergement prod À CONFIRMER |
| **Mailpit** | Réception d'emails en développement local | Emails de test uniquement | Compose racine | CONFIRMÉ (dev uniquement) |

## Principes de lecture

- **Codé ≠ activé** : chaque ligne « PARTIELLEMENT CONFIRMÉ » exige une vérification de configuration (variables d'environnement de production, contrats) avant toute affirmation publique nominative — la Privacy Policy (§8) maintient donc des marqueurs sur Brevo et le fournisseur d'embeddings.
- **Minimisation** : par conception, les seules données transmises à un tiers sont celles nécessaires à sa fonction (email de destination pour Brevo ; texte borné pour les embeddings externes éventuels ; tuiles sans identité pour la carte).
- **Transferts** : les pays de traitement par prestataire ne sont pas établis par le dépôt (V-04) — aucune localisation n'est affirmée dans les documents publics.

## Références

Privacy Policy §8/§13 ; `04-data-security/09-PROVIDERS-AND-TRANSFERS.md` ; registre des validations V-04/V-16.
