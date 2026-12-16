# Sauvegardes et reprise

## Objectif

État honnête : ce que le dépôt prouve en matière de sauvegarde/restauration, et ce qui doit être établi avant de promettre quoi que ce soit aux utilisateurs.

## Ce qui est démontré (CONFIRMÉ)

- **Données transactionnelles** : PostgreSQL fait foi ; l'export personnel est une copie fonctionnelle pour l'utilisateur (plafonnée), pas une sauvegarde système.
- **Fichiers** : MinIO, avec nettoyage asynchrone à la suppression de compte (file dédiée, réessais).
- **Reconstruction possible pour les dérivés** : index Meilisearch et fils Redis sont reconstruisibles depuis la base (files d'indexation/fanout) — mais aucune procédure de reconstruction n'est documentée comme éprouvée.
- **Dépôt Git** : l'historique du code est sauvegardé par le forges habituel (hors périmètre de cette fiche).

## Ce qui n'est pas établi (NON VÉRIFIÉ)

- **Sauvegardes de production** : ni calendrier, ni rétention, ni localisation, ni **test de restauration** n'apparaissent dans le dépôt.
- **Sort des sauvegardes à la suppression de compte** : point juridique ouvert (V-05/V-19) — les documents publics ne promettent aucun délai d'effacement des copies de secours.
- **Objectifs de reprise** (RPO/RTO) : inexistants à ce stade.

## Plan minimal proposé

1. Sauvegardes chiffrées et datées (BD + bucket), rétention définie et **purge post-suppression documentée**.
2. Test de restauration trimestriel consigné (délai mesuré, écarts corrigés).
3. Procédure de reconstruction des dérivés (index, files) en cas de perte Redis/Meilisearch.
4. Publication prudente : ne décrire aux utilisateurs que ce qui a été **éprouvé** (test de restauration daté).
