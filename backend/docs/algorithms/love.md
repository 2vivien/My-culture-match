# Algorithmes — Love (Matching)

> **Pointeur.** Ce document ne définit aucune formule. L'autorité unique des formules Love est [`docs/love-algorithm/02-mathematical-scoring.md`](../../../docs/love-algorithm/02-mathematical-scoring.md) : grilles W10/W4, réciprocité géométrique, confiance/couverture, calibration affichée 0..97 sans plancher, MMR. Ne pas recopier ni mettre à jour de poids ici.

## État réel (V2 implémenté, désactivé par défaut)

- Le moteur V2 est implémenté derrière le flag `LOVE_RANKER_V2` (`on`/`off`), défaut **`off`** (`backend/src/config/env.ts`, `backend/.env.example`) : tant que l'environnement n'est pas basculé, la production et la CI exécutent le chemin legacy. Le V2 est disponible dès que la variable passe à `on`.
- Dispatch : `backend/src/modules/love/love.service.ts` (`getLoveCandidates`, `searchLove`) et `love.conversation.ts` pour la conversation. En cas d'erreur du V2 pendant une recherche, fallback legacy **sans reconsommer** le quota search (`love.service.ts`).
- Le legacy conserve `compatLove` (`backend/src/modules/culture-engine/scoring.ts`, marqué `@deprecated`) : il ne sert qu'au fallback (`love/legacy/*`) et au score persisté au swipe (`love.swipe.ts`). Ne pas l'utiliser pour le moteur V2.

## Quotas (valeurs par défaut)

| Variable | Défaut | Sens |
|---|---|---|
| `LOVE_DAILY_SEARCH_LIMIT` | 3 | recherches sur fenêtre glissante `LOVE_SEARCH_WINDOW_DAYS` (défaut 7 jours, ZSET Redis) — malgré le nom, pas un quota journalier |
| `LOVE_CONVERSATION_LLM_LIMIT` | 12 | appels d'analyse conversationnelle / jour UTC (conversation V2 uniquement) |
| `LOVE_DAILY_REQUEST_LIMIT` | 30 | requêtes Love / jour UTC (inchangé) |

`0` = illimité. Le quota `search` est consommé par le service partagé `love.quota.service.ts`, y compris par la recherche legacy.

## Éligibilité

- Gate profil = booléen réel `users.profileCompleted = true` (pas de seuil « ≥ 80 % »), âge ≥ 18, compte non banni ; consentement et blocage appliqués côté serveur (voir l'autorité 02 et les modules ci-dessous).

## Événements et migration

- Table `love_events` (`backend/src/infrastructure/database/schema.ts`, écrits par `love.events.ts`) ; migration [`backend/drizzle/0045_love_events.sql`](../../drizzle/0045_love_events.sql) **à appliquer au déploiement**.

## Modules (`backend/src/modules/love/`)

- Configuration pure (grilles W10/W4, constantes) : [`love.config.ts`](../../src/modules/love/love.config.ts)
- Composantes directionnelles : [`love.components.ts`](../../src/modules/love/love.components.ts), [`love.directional.ts`](../../src/modules/love/love.directional.ts)
- Réciprocité et calibration : [`love.reciprocity.ts`](../../src/modules/love/love.reciprocity.ts)
- Re-ranking MMR : [`love.rerank.ts`](../../src/modules/love/love.rerank.ts)
- Quotas : [`love.quota.service.ts`](../../src/modules/love/love.quota.service.ts)
- Événements : [`love.events.ts`](../../src/modules/love/love.events.ts)
- Dispatch : [`love.service.ts`](../../src/modules/love/love.service.ts)
- Fallback legacy : dossier [`legacy/`](../../src/modules/love/legacy/) (`love-legacy.candidates.ts`, `love-legacy.search.ts`, `love-legacy.shared.ts`)
