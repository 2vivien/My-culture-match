# Architecture des données

## Objectif

Décrire où vivent les données, qui fait foi, et comment les copies dérivées (recherche, fil, vecteurs) sont entretenues.

## Source de vérité : PostgreSQL (Drizzle)

- Schéma unique `backend/src/infrastructure/database/schema.ts`, accès via Drizzle ORM sur le driver `postgres`.
- Familles de tables : utilisateurs et profils (`users`, profils Love), réglages (`user_settings`, `consent_settings`, `user_location_settings`), contenus (`posts`, `comments`, `stories`, sondages, événements), relations (`follows`, `blocks`, `love_matches`, `love_profiles`), messagerie (`conversations`, `messages`, temporels, capsules), tribus (`tribes`, `tribe_members`, règles), signalements/modération (`reports`, `media_moderation`), notifications, mémoire relationnelle (`relationship_memory_phases`…). **CONFIRMÉ** par le schéma et les services lus en P4.
- **Migration** : `drizzle-kit generate/migrate` ; les migrations récentes sont manuscrites (snapshots arrêtés à 0010, SQL jusqu'à 0019) — tout SQL généré doit être relu. Scripts `people-nearby-*.sql` hors journal.

## Redis : éphémère, files et fanout

Sessions et révocation, présence (expiration 2 min), clés de réglages/présence purgées à la suppression, files BullMQ (`email`, `moderation.scan`, `culture-engine.*`, `media.process`, `search.index`, `feed.fanout`, `community.quality`, nettoyage de compte), ensembles triés du fil et compteurs en attente de flush.

## Meilisearch : dérivé de recherche

Index `posts` alimenté par la file `search.index` ; la suppression de compte y purge les documents de l'utilisateur (au mieux : un échec est journalisé, pas bloquant).

## MinIO (S3) : médias

Téléversements par URLs présignées (POST/PUT signés à durée limitée), bucket configuré par variables d'environnement ; le nettoyage à la suppression de compte passe par une file dédiée avec réessais (backoff exponentiel) et repli direct. Le recensement des clés couvre avatars, bannières, posts, stories, messages, modération média, messages temporels et capsules relationnelles.

## Vecteurs et mémoire

Les embeddings de la mémoire relationnelle sont stockés en base (phases) ; le fournisseur est local par défaut (`hash-96`) ou externe si configuré — voir `04-data-security/03-AI-AND-PERSONAL-DATA.md`.

## Export et suppression (vue données)

- **Export** (`GET /api/users/me/export`) : assemblage de lectures plafonnées (10 000/liste) sur les tables listées en `04-data-security/07`, secrets retirés avant sérialisation.
- **Suppression** (`deleteAccount`) : recensement des médias **avant** transaction, révocation des sessions, transaction BD (cascades + transfert de tribus + détachements de modération), puis purges secondaires et nettoyage médias asynchrone. Les sauvegardes ne sont pas traitées dans ce flux — **point ouvert** (V-19).
