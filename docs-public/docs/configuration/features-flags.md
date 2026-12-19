---
title: Drapeaux de fonctionnalités
description: IA optionnelle, voix, assistant et moteurs V2 désactivés par défaut.
sidebar_position: 3
---

# Drapeaux de fonctionnalités

Plusieurs fonctionnalités sont présentes dans le code mais désactivées par défaut. Elles ne doivent pas être documentées comme disponibles sans activation explicite.

## Moteurs de recommandation

| Variable | Défaut | Effet |
|---|---|---|
| `FEATURE_EXPLORE_V2` | `false` | Explore V2 (orchestration) au lieu du moteur classique |
| `FEATURE_COMMUNITY_SIGNAL` | `false` | Signal communautaire ADR-007 |
| `FEATURE_FEED_V2` | `false` | Recommandation de posts multi-sources ADR-008 |
| `FEATURE_MESSAGE_RANKING` | `false` | Classement des messages ADR-009 |
| `LOVE_RANKER_V2` | `on` | Seule bascule active par défaut : moteur réciproque V2 Love |

## IA conversationnelle Love et agent

| Variable | Défaut | Effet |
|---|---|---|
| `AI_PROVIDER` | absent | `openai_compatible`, `anthropic` ou `fake` ; absent = parser déterministe seul |
| `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY` | absents | Modèle et accès du fournisseur IA |
| `AI_TIMEOUT_MS` | absent (500 à 60000) | Délai d'appel IA |
| `LOVE_AI_*` | alias transitoire | Anciens noms lus encore une release si `AI_PROVIDER` est absent |
| `STT_PROVIDER`, `STT_MODEL`, `STT_BASE_URL`, `STT_API_KEY`, `STT_TIMEOUT_MS` | absents | Dictée vocale ; absente = désactivée |
| `TTS_PROVIDER`, `TTS_MODEL`, `TTS_VOICE`, `TTS_BASE_URL`, `TTS_API_KEY` | absents | Lecture à voix haute ; absente = désactivée |
| `AGENT_MESSAGING_ENABLED` | `false` | Assistant privé de messagerie (reformuler, traduire, résumer) |

Quotas journaliers associés (0 = illimité) : `AGENT_STT_DAILY_LIMIT` (30), `AGENT_ONBOARDING_DAILY_LIMIT` (40), `AGENT_MESSAGING_DAILY_LIMIT` (30), `AGENT_TTS_DAILY_LIMIT` (30).

## Retrait du swipe Love

`LOVE_SWIPE_REQUIRES_SNAPSHOT` : `log` (défaut, appels comptés et journalisés) ou `enforce` (réponse `410 USE_SNAPSHOT_ACTIONS`). Basculez vers `enforce` après une semaine sans appels legacy observés dans les logs.

:::warning Règle de documentation
Une fonctionnalité derrière un drapeau désactivé par défaut est décrite comme optionnelle dans ce site, jamais comme disponible par défaut. Vérifiez toujours la valeur de référence dans `backend/src/config/env.ts`.
:::
