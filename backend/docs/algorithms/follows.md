# Algorithmes — Follow / Following

L'abonnement (`follow`) est la **seule** relation sociale de la plateforme. Il remplace les anciens
systèmes Connexion / Companion / Interested / Friendship, supprimés sans migration ni compatibilité.

## Statuts

| Statut | Signification |
|---|---|
| `ACCEPTED` | Abonnement actif ; le profil cible est public ou la demande a été acceptée. |
| `PENDING` | Demande en attente ; le profil cible est privé (`isPrivate`). |

Une paire est identifiée par `(followerId, followingId)` (clé primaire). Les compteurs
`followersCount`/`followingCount` des profils sont maintenus en transaction lors des transitions.

## Cycle de vie

```
POST /api/users/:id/follow
  → profil public  → INSERT follows (ACCEPTED) → notification + event follow:accepted
  → profil privé   → INSERT follows (PENDING)  → notification follow_request + event follow:request
  → blocage dans un sens ou dans l'autre       → refus BLOCKED

POST /api/follows/requests/:id/accept → PENDING → ACCEPTED (notification + event)
DELETE /api/follows/requests/:id      → PENDING supprimé (refus silencieux)
DELETE /api/users/:id/follow          → suppression de la relation ACCEPTED/PENDING
POST /api/follows/:id/block           → blocage global (conservé, indépendant des follows)
```

Un nouvel abonnement sur une paire existante est idempotent (`onConflictDoNothing`) ; la transition
d'acceptation est atomique (`returning`, vérification du blocage en transaction).

## Suggestions

`getFollowSuggestions()` dans `src/modules/users/users.service.ts` produit les profils suggérés :
filtre par `canViewProfile()` et par pays/localisation visibles, exclusion des utilisateurs déjà
suivis, bloqués et dont la suggestion a été masquée. Les traits partagés sont masqués si le pays est
masqué. Le cron nightly `workers/crons.ts` utilise la même source et aucun cache `connections:*`.

## Règles métier

- Blocage global : si A bloque B, B est invisible partout (feed, recherche, suggestions, Love, chat).
- Visibilité des listes : `canViewFollowLists()` (compte privé, blocage, `profileVisibility`).
- Stories, Explore, partage, audience de position et auditeurs d'événements lisent les follows
  `ACCEPTED` (ou leur intersection mutuelle pour le partage de position).
- Aucune ancienne route `/api/connections/*` ou `/api/requests/*` n'est conservée.

## Implémentation

- `src/modules/follows/follows.routes.ts` — routes de demande, acceptation, refus, liste, blocage.
- `src/modules/users/users.service.ts` — transitions, compteurs, suggestions, listes.
- Table `follows` dans `src/infrastructure/database/schema.ts` (index `follows_following_idx`,
  `follows_following_status_idx`, `follows_follower_status_idx`).
