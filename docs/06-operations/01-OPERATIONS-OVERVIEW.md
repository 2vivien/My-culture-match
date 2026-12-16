# Vue d'ensemble exploitation

## Objectif

Distinguer l'outillage présent dans le dépôt des procédures opérationnelles effectivement établies.

## Ce qui est en place (CONFIRMÉ)

- **Chaîne CI** : workflows GitHub factorisés (lint, typecheck+build, tests unitaires et d'intégration backend, couverture 80 %, E2E web sur backend buildé), services de test éphémères, déploiement GHCR en déclenchement manuel pour la production.
- **Observabilité codée** : Sentry (erreurs), métriques Prometheus/Better Stack mentionnées dans l'architecture, journalisation applicative et administrative, files avec DLQ et réessais pour les traitements critiques.
- **Tests** : unitaires + intégration backend (services réels via compose), E2E Playwright web (dont documentation publique).
- **Release engineering** : document interne dédié (`docs/RELEASE_ENGINEERING.md`).

## Ce qui n'est pas formalisé (NON VÉRIFIÉ)

- Astreinte, niveaux de service, runbooks d'incident, exercices de restauration, sauvegardes prouvées : aucun de ces éléments n'est établi par le dépôt (voir fiches dédiées et registre des risques).
- La présence d'un outil (Sentry, files DLQ) ne vaut pas procédure éprouvée : c'est l'écart central à combler avant une exploitation publique sereine.

## Lecture d'ensemble

Le projet dispose d'une **chaîne de construction et de vérification sérieuse** (CI factorisée, tests, déploiement automatisé borné), mais d'une **couche d'exploitation humaine encore à construire** (support, modération opérationnelle, incidents, sauvegardes). Les fiches suivantes détaillent chaque domaine dans cet esprit.
