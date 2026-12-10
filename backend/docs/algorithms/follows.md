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

Endpoint : `GET /api/follows/suggestions`. Spécification complète et formules exactes :
[`docs/FOLLOWS_ALGORITHM.md`](../../../docs/FOLLOWS_ALGORITHM.md) ; inventaire des paramètres :
[`docs/RECOMMANDATIONS_AMIS_PARAMETRES.md`](../../../docs/RECOMMANDATIONS_AMIS_PARAMETRES.md).

Pipeline (résumé) :

1. **Filtres durs ordonnés** : soi-même → paire existante (`ACCEPTED` ou `PENDING`) → blocage → dismiss → ban → discovery → request → profil consultable → âge ≥ 16 → profil complété. La géographie n'est jamais un filtre dur.
2. **Retrieval borné S1–S7** : friends-of-friends triés (500 → 200), nouveaux profils (30), tribus partagées (100), pool général borné (300 → 100), nearby autorisé (≤ 50 km), événements partagés (RSVP `interested` conservé), exploration déterministe par hash.
3. **Score pondéré exact** :

```
F = weightedMean[(0.20, interest), (0.15, culture), (0.15, language),
                 (0.12, community), (0.10, graph), (0.10, geo),
                 (0.08, activity), (0.05, communication),
                 (0.05, completeness)]        // terme absent = neutralisé

interest = weightedMean[(2, J(values)), (1, J(criteria))]
culture  = weightedMean[(2, countryEq si visible), (1, eq(diaspora)),
                        (1, eq(preference)), (1, eq(familyQuiz))]
language = J(languages) ; community = J(tribeIds)
graph    = 1 - exp(-0.4 * min(mutual, 20))
geo      = exp(-d/25) si autorisé et d ≤ 50 km, sinon ABSENT
activity = weightedMean[(0.55, 2^(-ageDays/30)),
                        (0.30, 1 - exp(-0.8 * min(sharedRsvp, 5))),
                        (0.15, logPopularity)]
logPopularity = clamp01(log1p(n) / log1p(10000))
communication : défini mais NON branché (absent tant que les signaux de conversation ne sont pas autorisés)
completeness  = filled / 9
```

4. **Reranking** : MMR `0.75·F - 0.25·maxSim` (λ = 0.75), plafonds même ville 3 / ville inconnue 6 / tribu principale 4 / bridge 8, sérendipité 2/20 avec `F ≥ 0.2`. Raisons uniquement depuis les features utilisées (sous-score ≥ 0.2). Ethnie, région, résidence IP et `level`/XP : jamais dans le score ni les raisons.
5. **Cache** : `follows:suggestions:v2:<userId>`, TTL TTL 86400, préchauffé par le cron `user.suggestions` ; invalidation sur follow/unfollow/block/dismiss/consentement. Aucun cache `connections:*`.
6. **KPI** : follow significatif (conservé, premier message/réponse, absence de block/report), pas le CTR.

## Règles métier

- Blocage global : si A bloque B, B est invisible partout (feed, recherche, suggestions, Love, chat).
- Visibilité des listes : `canViewFollowLists()` (compte privé, blocage, `profileVisibility`).
- Stories, Explore, partage, audience de position et auditeurs d'événements lisent les follows
  `ACCEPTED` (ou leur intersection mutuelle pour le partage de position).
- Aucune ancienne route `/api/connections/*` ou `/api/requests/*` n'est conservée.

## Implémentation

- `src/modules/follows/follows.routes.ts` — routes de demande, acceptation, refus, liste, blocage.
- `src/modules/follows/follow-suggestion.*.ts` — retrieval S1–S7, filtres durs, features, score `F`, MMR/diversité, raisons, cache `follows:suggestions:v2`.
- `src/modules/users/users.service.ts` — transitions, compteurs, listes.
- Table `follows` dans `src/infrastructure/database/schema.ts` (index `follows_following_idx`,
  `follows_following_status_idx`, `follows_follower_status_idx`).
