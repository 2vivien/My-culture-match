---
title: Prérequis
description: Versions de Node, Docker et outils nécessaires.
sidebar_position: 2
---

# Prérequis

## Environnement requis

| Outil | Version minimale | Usage |
|---|---|---|
| Node.js | 20+ (22 recommandé) | Backend et web, CI |
| npm | fourni avec Node | Installation des dépendances |
| Docker | récent | Postgres, Redis, Meilisearch, MinIO, Mailpit |
| Docker Compose | v2 | Orchestration locale (`docker compose`) |
| Git | récent | Récupération du dépôt |

Le `engines` du backend exige Node `>=20` et celui du web Node `>=20` également. La CI utilise Node 22 partout (valeur par défaut du composite `.github/actions/setup-node-deps`).

## Ports utilisés en local

| Port | Service |
|---|---|
| 3000 | Backend Hono |
| 5173 | Web Vite |
| 5432 | PostgreSQL |
| 6379 | Redis |
| 7700 | Meilisearch |
| 9000 | MinIO (API S3) |
| 9001 | MinIO (console) |
| 1025 | Mailpit (SMTP) |
| 8025 | Mailpit (interface web des e-mails captés) |

Si un port est déjà occupé, arrêtez le processus concerné ou ajustez la configuration de l'environnement (`PORT` pour le backend).

## Systèmes supportés

Le développement documenté suppose Linux, macOS ou Windows avec Docker Desktop/WSL2. Les commandes de ce site utilisent une syntaxe bash compatible avec ces environnements.
