# Analytics & funnel produit (issue 13)

> Statut : table et endpoint livrés ; **instrumentation partielle**. Seuls les événements listés comme « émis » le sont automatiquement par le backend. Les autres sont acceptés par l'endpoint authentifié ou restent à instrumenter.

## Événements émis automatiquement

| Événement | Producteur | Propriétés |
| --- | --- | --- |
| `signup_completed` | `ensureUser()` (`auth.service.ts`), à la création effective du compte (OTP ou OAuth) | `{}` |
| `onboarding_completed` | `completeOnboarding()` (`onboarding.service.ts`), après la mise à jour du profil | `{}` |
| `follow_sent` | `followUser()` (`users.service.ts`), à la création d'un suivi public ou d'une demande PENDING | `status` = `ACCEPTED` (public, accepté immédiatement) ou `PENDING` (demande sur compte privé) |
| `follow_accepted` | `acceptFollowRequest()` (`users.service.ts`) | `{}` |
| `love_like`, `love_pass` | `swipe()` (`love.swipe.ts`), sur un swipe direct | `{}` |
| `love_request_sent` | `swipe()` (`love.swipe.ts`), seulement si le like reste en attente | `{}` |
| `love_request_accepted` | `acceptLoveRequest()` (`love.requests.ts`) | `{}` |
| `follow_declined` | `declineFollowRequest()` (`users.service.ts`) | `{}` |
| `love_request_declined` | `declineLoveRequest()` (`love.requests.ts`) | `{}` |
| `impression` | `getFeed()` (`feed.service.ts`) | `count` = nombre de posts renvoyés |

Points de transition uniques : `swipe()` est appelé aussi bien par la route `/love/swipe` que par l'acceptation/refus d'une requête ; le paramètre `origin: 'request'` évite de compter deux fois le like initial. `acceptFollowRequest()` couvre la route REST et le lien de notification. Les écritures passent toutes par `recordProductEvent()` : best-effort (try/catch + warn), une panne d'analytics ne fait jamais échouer l'action utilisateur. Aucune propriété ne contient d'email, de coordonnées, de contenu de message ni d'identifiant de tiers (sanitisation dans `product-events.policy.ts`).

Limites connues :
- `impression` est **agrégée par requête getFeed** (`count`), pas un événement par post, et n'est pas émise pour un fil vide ni pour le feed visiteur (`getGuestFeed`).
- La promotion en masse des demandes PENDING lors du passage d'un compte en public (`setAccountPrivacy`) n'émet pas `follow_accepted` (évite N écritures en boucle).
- Le refus d'une demande Follow ou Love émet respectivement `follow_declined` et `love_request_declined` ; le signal détaillé reste aussi dans `love_events` / Prometheus.

## Événements acceptés par l'endpoint mais non émis automatiquement (à instrumenter)

`signup_started`, `onboarding_started`, `profile_completed`, `culture_explored`, `profile_viewed`, `match_generated`, `match_explained_viewed`, `first_message_sent`, `first_message_replied`, `conversation_started`, `report_submitted`, `user_blocked`, `retention_D1`, `retention_D7`, `retention_D30`, `post_open`, `post_like`, `tribe_impression`, `tribe_join`, `tribe_dismiss`, `search_performed`.

`feed_impression` reste accepté par l'endpoint HTTP (ancien nom de la taxonomie) ; aucun producteur interne ne l'émet et aucune traduction automatique vers `impression` n'est effectuée.

## À instrumenter (absents de la taxonomie fermée, à ajouter à la policy avant usage)

`love_mutual_match`, `love_profile_open`, `love_reply` (ces deux derniers existent déjà dans `love_events` mais pas dans `product_events`).

## KPIs

- Activation (signup → onboarding) : mesurable (`signup_completed` puis `onboarding_completed`, même utilisateur).
- Follow acceptance rate : **calculé uniquement sur le sous-ensemble `status = 'PENDING'`**. Un suivi public est accepté immédiatement (`status = 'ACCEPTED'`) et n'émet aucun `follow_accepted` : il ne doit pas entrer dans le dénominateur. Dénominateur = `COUNT(follow_sent WHERE properties->>'status' = 'PENDING')`, numérateur = `COUNT(follow_accepted)`, sur la même fenêtre temporelle. Le ratio global `follow_accepted / follow_sent` serait artificiellement bas et ne mesure pas l'acceptation des demandes.
- Love request rate : mesurable (`love_request_sent` / `love_request_accepted`, `love_like`).
- Feed exposure : mesurable via `impression.count`.
- Match rate, first-message rate, conversation rate & depth, retention D1/D7/D30, report/abuse rate, culture discovery : **à instrumenter**.

## Implémentation

- Table `product_events` (userId, event, properties jsonb, createdAt) — migration `backend/drizzle/0047_product_events.sql`.
- Endpoint `POST /api/analytics/event` (authentifié, rate-limited à 120/min) — `product-events.routes.ts`.
- Taxonomie fermée + sanitisation — `backend/src/modules/analytics/product-events.policy.ts`.
- Rétention : purge quotidienne bornée à 1 000 lignes (`crons.ts`, `purgeProductEvents`).
- Agrégation via requêtes SQL / vue admin `/api/admin/analytics` ; dashboard Grafana ou page admin : **à faire**.

## Références

- `backend/src/modules/admin/admin.service.ts` (analyticsQuerySchema)
- `docs/OBSERVABILITY_SLOS.md`
- `docs/love-algorithm/04-reciprocal-graph.md` (noms `love_like`/`love_pass`)
